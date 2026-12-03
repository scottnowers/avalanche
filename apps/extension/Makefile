SHELL := /usr/bin/env bash
.SHELLFLAGS := -eu -o pipefail -c

.PHONY: dev lint format test build
dev:    ; pnpm --filter @avalanche/extension dev
lint:   ; pnpm --filter @avalanche/extension lint
format: ; pnpm --filter @avalanche/extension format
test:   ; pnpm --filter @avalanche/extension test
build:  ; pnpm --filter @avalanche/extension build
