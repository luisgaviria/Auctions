// cmd/geocode/main.go
//
// Geocode worker — finds every auction with lat='0' and fills in
// real coordinates from the MapTiler API (5 req/s rate limit).
//
// Failed addresses retain their error and retry schedule in the database.
//
// Usage (from the backend/ directory):
//
//	MAPTILER_API_KEY=... go run ./cmd/geocode
//
// Or with the full .env file in development:
//
//	go run ./cmd/geocode
package main

import (
	"backendAuction/utils"
	"context"
	"database/sql"
	"errors"
	"log"
	"os"
	"time"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
)

func main() {
	// Load .env in non-prod environments (GitHub Actions sets ENV=PROD).
	if os.Getenv("ENV") != "PROD" {
		if err := godotenv.Load(); err != nil {
			log.Fatal("error loading .env file")
		}
	}

	dbURL, err := getDatabaseURL()
	if err != nil {
		log.Fatal(err)
	}

	db, err := sql.Open("postgres", utils.EnsureBinaryParameters(dbURL))
	if err != nil {
		log.Fatalf("db open: %v", err)
	}
	defer db.Close()

	if err := db.Ping(); err != nil {
		log.Fatalf("db ping: %v", err)
	}
	log.Println("[geocode] connected to database")
	utils.InitTables(db)

	// 60-minute ceiling — enough to backfill hundreds of rows at 5 req/s.
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Minute)
	defer cancel()

	if err := utils.RunGeocodeWorker(ctx, db); err != nil {
		log.Fatalf("[geocode] worker failed: %v", err)
	}
}

func getDatabaseURL() (string, error) {
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		return "", errors.New("DATABASE_URL not set")
	}
	return dbURL, nil
}
