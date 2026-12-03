SHELL := /usr/bin/env bash
.SHELLFLAGS := -eu -o pipefail -c

ROOT_DIR := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))
APPS := apps/extension

.DEFAULT_GOAL := help

## help: print this list
.PHONY: help
help:
	@awk 'BEGIN{FS=":.*?## "} /^[a-zA-Z0-9_./-]+:.*?## / {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

## bootstrap-dev: install all tooling on a fresh machine
.PHONY: bootstrap-dev
bootstrap-dev: ## install all tooling on a fresh machine
	scripts/bin/bootstrap-dev.sh

## dev: build the extension in watch mode
.PHONY: dev
dev: ## build the extension in watch mode
	@for app in $(APPS); do $(MAKE) -C $$app dev; done

## build: produce the unpacked extension in apps/extension/dist
.PHONY: build
build: ## produce the unpacked extension in apps/extension/dist
	@for app in $(APPS); do $(MAKE) -C $$app build; done

## lint: run all linters across all apps and root configs
.PHONY: lint
lint: ## run all linters across all apps and root configs
	pnpm exec prettier --check .
	@for app in $(APPS) packages/filter-compiler; do $(MAKE) -C $$app lint; done

## format: auto-fix formatting and lint where safe
.PHONY: format
format: ## auto-fix formatting and lint where safe
	pnpm exec prettier --write .
	@for app in $(APPS) packages/filter-compiler; do $(MAKE) -C $$app format; done

## test: run all unit tests
.PHONY: test
test: ## run all unit tests
	@for app in $(APPS) packages/filter-compiler; do $(MAKE) -C $$app test; done

## deps-check: verify every locked dependency against Bitbison grants (skipped without the CLI)
.PHONY: deps-check
deps-check: ## verify every locked dependency against Bitbison grants (skipped without the CLI)
	scripts/bin/deps-check.sh

## install-hooks: symlink scripts/git-hooks/* into .git/hooks/
.PHONY: install-hooks
install-hooks: ## symlink scripts/git-hooks/* into .git/hooks/
	@mkdir -p .git/hooks
	@for hook in scripts/git-hooks/*; do \
	    [ -f "$$hook" ] || continue; \
	    ln -sf "$(ROOT_DIR)/$$hook" ".git/hooks/$$(basename $$hook)"; \
	    echo "installed $$(basename $$hook)"; \
	done

## update-lists: refetch filter lists and recompile all rulesets + engines
.PHONY: update-lists
update-lists: ## refetch filter lists and recompile all rulesets + engines
	scripts/bin/update-lists.sh

## load: open chrome://extensions with instructions to load the built extension
.PHONY: load
load: ## open chrome://extensions with instructions to load the built extension
	scripts/bin/load-extension.sh

## smoke: run the end-to-end smoke test (Playwright + bundled Chromium)
.PHONY: smoke
smoke: ## run the end-to-end smoke test (Playwright + bundled Chromium)
	node --experimental-strip-types scripts/bin/smoke-test.mts
