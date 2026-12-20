AIR := $(HOME)/go/bin/air
FRONTEND_DIR := frontend
BACKEND_DIR  := backend
NVM_NODE_BIN := $(HOME)/.nvm/versions/node/$(shell tr -d '\n' < .nvmrc)/bin
FRONTEND_PATH := $(if $(wildcard $(NVM_NODE_BIN)/node),$(NVM_NODE_BIN):$(PATH),$(PATH))

.PHONY: dev backend frontend scrape geocode test test-backend test-frontend test-e2e check check-backend check-frontend check-all install-air build-backend build-frontend build

dev:
	make -j2 backend frontend

# Run backend only (hot-reload via air)
backend:
	cd $(BACKEND_DIR) && $(AIR)

# Run frontend only (clears Vite cache first)
frontend:
	cd $(FRONTEND_DIR) && PATH="$(FRONTEND_PATH)" rm -rf node_modules/.vite && PATH="$(FRONTEND_PATH)" npm run dev

scrape:
	cd $(BACKEND_DIR) && go run ./cmd/dryrun

geocode:
	cd $(BACKEND_DIR) && go run ./cmd/geocode

test: test-backend test-frontend

test-backend:
	cd $(BACKEND_DIR) && go test ./...

test-frontend:
	cd $(FRONTEND_DIR) && PATH="$(FRONTEND_PATH)" npm test

test-e2e:
	cd $(FRONTEND_DIR) && ASTRO_TELEMETRY_DISABLED=1 PATH="$(FRONTEND_PATH)" npm run test:e2e

# Deterministic verification harness
check-backend:
	cd $(BACKEND_DIR) && go vet ./... && go test -race ./... && go build ./...

check-frontend:
	cd $(FRONTEND_DIR) && PATH="$(FRONTEND_PATH)" npm test && ASTRO_TELEMETRY_DISABLED=1 PATH="$(FRONTEND_PATH)" npm run build

check: check-backend check-frontend

check-all: check test-e2e

# Install air if missing
install-air:
	go install github.com/air-verse/air@latest
	@echo "air installed at $(HOME)/go/bin/air"
	@echo "Add $(HOME)/go/bin to your PATH to use 'air' directly:"
	@echo "  echo 'export PATH=\$$PATH:\$$HOME/go/bin' >> ~/.zshrc && source ~/.zshrc"

build-backend:
	cd $(BACKEND_DIR) && go build -o output/backend

build-frontend:
	cd $(FRONTEND_DIR) && ASTRO_TELEMETRY_DISABLED=1 PATH="$(FRONTEND_PATH)" npm run build

build: build-backend build-frontend
