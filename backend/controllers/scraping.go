package controllers

import (
	"backendAuction/config"
	"backendAuction/utils"
	"context"
	"crypto/subtle"
	"database/sql"
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"sync/atomic"
	"time"
)

type ScrapingController struct {
	DB      *sql.DB
	running atomic.Bool
	runFn   func(ctx context.Context, db *sql.DB) error
}

type ScrapingResponse struct {
	Message string `json:"message"`
	Count   int    `json:"count"`
}

func extractScrapeToken(r *http.Request) string {
	if secret := strings.TrimSpace(r.Header.Get("X-Scrape-Secret")); secret != "" {
		return secret
	}
	authHeader := r.Header.Get("Authorization")
	if parts := strings.SplitN(authHeader, " ", 2); len(parts) == 2 && parts[0] == "Bearer" {
		return strings.TrimSpace(parts[1])
	}
	return ""
}

func (c *ScrapingController) StartScraping(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	expected := config.LookupScrapeSecret()
	if expected == "" {
		writeJSONError(w, http.StatusServiceUnavailable, "Scraping endpoint is not configured")
		return
	}
	provided := extractScrapeToken(r)
	if len(provided) != len(expected) || subtle.ConstantTimeCompare([]byte(provided), []byte(expected)) != 1 {
		writeJSONError(w, http.StatusUnauthorized, "Unauthorized")
		return
	}

	if !c.running.CompareAndSwap(false, true) {
		writeJSONError(w, http.StatusConflict, "Scraping is already in progress")
		return
	}

	run := c.runFn
	if run == nil {
		run = utils.ScrapAllSites
	}

	// The HTTP request context is cancelled as soon as the response is sent,
	// so we detach from it and use a fresh context with an explicit timeout.
	// 60 minutes covers scrapers + assessor/registry enrichment second passes.
	go func() {
		defer c.running.Store(false)
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Minute)
		defer cancel()
		if err := run(ctx, c.DB); err != nil {
			log.Printf("[scraping] run incomplete: %v", err)
		}
	}()

	w.WriteHeader(http.StatusAccepted)
	_ = json.NewEncoder(w).Encode(ScrapingResponse{
		Message: "Scraping started successfully",
	})
}
