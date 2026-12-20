# AGENTS.md — Auction & Company

Massachusetts real estate auction aggregator: Go REST API + scrapers/geocoder (`backend/`) and Astro 6 SSR + Svelte 5 / MapLibre frontend (`frontend/`).

## Repository Map

- `backend/` — Go HTTP API (`main.go`, `router.go`), controllers (`controllers/`), SQL/business logic (`services/`), models (`models/`), Goose migrations (`migrations/`), scrapers & geocoder (`utils/`, `cmd/dryrun`, `cmd/geocode`).
- `frontend/` — Astro 6 SSR pages (`src/pages/`), components (`src/components/`, `Map.svelte`), browser scripts (`src/scripts/`), styles (`src/styles/`), Vitest unit tests (`tests/scripts/`, `tests/components/`), Playwright E2E tests (`tests/e2e/`).
- `.ai/skills/` (symlinked from `.agents/skills/`) — task-specific engineering skills (`backend`, `frontend`, `backend-unit-tests`, `frontend-unit-tests`). Read the relevant `SKILL.md` before editing that area.
- `.github/workflows/` — `ci.yml` (Go + Astro CI) and `scrape.yml` (daily scrape + geocode cron).

## Verification Harness (Run After Every Change)

Use Node `v22.22.3` (see `.nvmrc`) for frontend commands.

```sh
make check          # Backend (go vet, go test -race, go build) + Frontend (vitest, astro check & build)
make check-backend  # Go vet, race tests, build
make check-frontend # Vitest unit tests + astro check & build
make test-e2e       # Playwright E2E suite against deterministic mock API (no live DB required)
make check-all      # Full harness: make check + make test-e2e
```

Development & data commands:

```sh
make dev            # Run backend (air) + frontend (astro dev)
make scrape         # Run all scrapers against DATABASE_URL (backend/cmd/dryrun)
make geocode        # Backfill missing lat/lng coordinates via MapTiler (backend/cmd/geocode)
```

## Critical Invariants (Do Not Break)

1. **PgBouncer / Supabase Transaction Pooler (`port 6543`)**:
   - `backend` uses `github.com/lib/pq`, which ignores `default_query_exec_mode=simple_protocol`.
   - Every PostgreSQL connection MUST go through `utils.EnsureBinaryParameters(dbURL)` so `binary_parameters=yes` is set and unnamed prepared statements do not collide across pooled connections.
2. **SQL Column Order & Shared Active Filter**:
   - Never use `SELECT *` for auction rows — always use `auctionCols` and `scanAuction(...)`.
   - Active status + ET date filtering MUST stay consistent via `activeFilter` across paginated list, map bounds, slug pages, and reports. Enforced by `backend/services/invariants_test.go`.
3. **Database Migrations**:
   - Add schema changes as a new sequential Goose SQL file under `backend/migrations/`. Never edit an already-applied migration.
4. **Frontend SSR ↔ Client Contract**:
   - `frontend/src/pages/index.astro` serializes initial SSR auctions and config into `#page-config`; `src/scripts/state.ts` hydrates from it. Keep both sides in sync.
   - `Map.svelte` is lazy-loaded only when the user opens Map View (`Show Map`). Once opened, it fetches all geocoded auctions immediately (no map pagination / Load More, no "Search this area" button).
   - Map/list coordination uses DOM `CustomEvent`s (`resizemap`, `auctionresultschange`, `markerclick`, `flytomarker`, `pantomarker`, `closemarkercarousel`).
5. **Security & Untrusted Data**:
   - Escape all scraped auction strings (`escapeHtml`) and sanitize links (`sanitizeUrl`) before inserting into HTML (cards and MapLibre popups).
   - Never expose private credentials in `VITE_*` variables or logs.
6. **Testing Discipline**:
   - Unit tests (`go test`, `vitest`) and E2E tests (`playwright`) MUST remain deterministic and offline (no live Supabase, MapTiler, or scraper HTTP requests).
   - When fixing a bug, add or update a unit or E2E test covering the regression.
