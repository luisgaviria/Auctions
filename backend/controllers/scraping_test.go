package controllers

import (
	"context"
	"database/sql"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestScrapingControllerAuthorizationAndConcurrency(t *testing.T) {
	t.Run("missing SCRAPE_SECRET fails closed with 503", func(t *testing.T) {
		t.Setenv("SCRAPE_SECRET", "")
		ctrl := &ScrapingController{}
		resp := httptest.NewRecorder()
		ctrl.StartScraping(resp, httptest.NewRequest(http.MethodPost, "/scraping/start", nil))
		if resp.Code != http.StatusServiceUnavailable {
			t.Errorf("status = %d, want %d", resp.Code, http.StatusServiceUnavailable)
		}
	})

	t.Run("invalid secret returns 401", func(t *testing.T) {
		t.Setenv("SCRAPE_SECRET", "super-secret")
		ctrl := &ScrapingController{}
		req := httptest.NewRequest(http.MethodPost, "/scraping/start", nil)
		req.Header.Set("Authorization", "Bearer wrong")
		resp := httptest.NewRecorder()
		ctrl.StartScraping(resp, req)
		if resp.Code != http.StatusUnauthorized {
			t.Errorf("status = %d, want %d", resp.Code, http.StatusUnauthorized)
		}
	})

	t.Run("valid secret starts once and rejects concurrent run with 409", func(t *testing.T) {
		t.Setenv("SCRAPE_SECRET", "super-secret")
		started := make(chan struct{})
		release := make(chan struct{})
		ctrl := &ScrapingController{
			runFn: func(context.Context, *sql.DB) error {
				close(started)
				<-release
				return nil
			},
		}

		req1 := httptest.NewRequest(http.MethodPost, "/scraping/start", nil)
		req1.Header.Set("X-Scrape-Secret", "super-secret")
		resp1 := httptest.NewRecorder()
		ctrl.StartScraping(resp1, req1)
		if resp1.Code != http.StatusAccepted {
			t.Fatalf("first status = %d, want %d", resp1.Code, http.StatusAccepted)
		}

		<-started

		req2 := httptest.NewRequest(http.MethodPost, "/scraping/start", nil)
		req2.Header.Set("Authorization", "Bearer super-secret")
		resp2 := httptest.NewRecorder()
		ctrl.StartScraping(resp2, req2)
		if resp2.Code != http.StatusConflict {
			t.Errorf("concurrent status = %d, want %d", resp2.Code, http.StatusConflict)
		}

		close(release)
	})
}
