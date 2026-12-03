SHELL := /usr/bin/env bash
.SHELLFLAGS := -eu -o pipefail -c

.PHONY: dev lint format test build
dev:    ; @echo "filter-compiler is a build tool; use 'pnpm --filter @avalanche/filter-compiler cli'"
lint:   ; pnpm --filter @avalanche/filter-compiler lint
format: ; pnpm --filter @avalanche/filter-compiler format
test:   ; pnpm --filter @avalanche/filter-compiler test
build:  ; @true
