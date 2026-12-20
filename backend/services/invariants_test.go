package services

import (
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"testing"
)

// TestAuctionQueryInvariants ensures auction queries never drift into SELECT *
// or diverge on the shared activeFilter status/date predicate.
func TestAuctionQueryInvariants(t *testing.T) {
	queries := map[string]string{
		"selectFilteredAuctions": selectFilteredAuctions,
		"selectAuctionsInBounds": selectAuctionsInBounds,
	}

	for name, q := range queries {
		t.Run(name, func(t *testing.T) {
			upper := strings.ToUpper(q)
			if strings.Contains(upper, "SELECT *") {
				t.Errorf("%s must use explicit auctionCols instead of SELECT *", name)
			}
			if !strings.Contains(q, auctionCols) {
				t.Errorf("%s must select explicit auctionCols", name)
			}
			if !strings.Contains(q, activeFilter) {
				t.Errorf("%s must reuse shared activeFilter predicate", name)
			}
		})
	}
}

// TestPostgresConnectionsUseBinaryParameters guards against PgBouncer/Supavisor
// transaction pooler (port 6543) prepared-statement collisions by requiring every
// non-test sql.Open("postgres", ...) call to route through EnsureBinaryParameters.
func TestPostgresConnectionsUseBinaryParameters(t *testing.T) {
	backendRoot := filepath.Join("..")
	openPattern := regexp.MustCompile(`sql\.Open\(\s*"postgres"\s*,\s*([^)]+)\)`)

	err := filepath.WalkDir(backendRoot, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if d.Name() == "tmp" || d.Name() == "output" {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}
		raw, readErr := os.ReadFile(path)
		if readErr != nil {
			return readErr
		}
		for _, match := range openPattern.FindAllStringSubmatch(string(raw), -1) {
			arg := strings.TrimSpace(match[1])
			if !strings.Contains(arg, "EnsureBinaryParameters") {
				t.Errorf("%s opens postgres without EnsureBinaryParameters: sql.Open(\"postgres\", %s)", path, arg)
			}
		}
		return nil
	})
	if err != nil {
		t.Fatalf("walk backend directory: %v", err)
	}
}

// TestMigrationsAreSequentialAndValid verifies Goose migrations keep sequential
// numbering and declare a -- +goose Up directive.
func TestMigrationsAreSequentialAndValid(t *testing.T) {
	migrationsDir := filepath.Join("..", "migrations")
	entries, err := os.ReadDir(migrationsDir)
	if err != nil {
		t.Fatalf("read migrations dir: %v", err)
	}

	prefixPattern := regexp.MustCompile(`^(\d{3})_.*\.sql$`)
	var numbers []int

	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".sql") {
			continue
		}
		m := prefixPattern.FindStringSubmatch(entry.Name())
		if m == nil {
			t.Errorf("migration %q does not follow NNN_description.sql naming", entry.Name())
			continue
		}
		n, err := strconv.Atoi(m[1])
		if err != nil {
			t.Errorf("parse migration number in %q: %v", entry.Name(), err)
			continue
		}
		numbers = append(numbers, n)

		raw, readErr := os.ReadFile(filepath.Join(migrationsDir, entry.Name()))
		if readErr != nil {
			t.Errorf("read migration %q: %v", entry.Name(), readErr)
			continue
		}
		if strings.TrimSpace(string(raw)) == "" {
			t.Errorf("migration %q is empty", entry.Name())
		}
		// Migrations 001–010 predate Goose (backfilled in InitTables); all new
		// migrations from 011 onward must include a Goose Up directive.
		if n >= 11 && !strings.Contains(string(raw), "-- +goose Up") {
			t.Errorf("migration %q is missing '-- +goose Up'", entry.Name())
		}
	}

	sort.Ints(numbers)
	for i, n := range numbers {
		want := i + 1
		if n != want {
			t.Errorf("migration sequence gap/duplicate at index %d: got %03d, want %03d", i, n, want)
		}
	}
}
