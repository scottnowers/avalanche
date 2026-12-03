#!/usr/bin/env bash
set -euo pipefail
#
# update-lists.sh — refetch all filter lists and recompile every generated artifact:
# DNR rulesets JSON, per-category cosmetic engines, trackerdb.engine, lists.lock.json, manifest.
# Needs network access (17 public filter-list URLs, see packages/filter-compiler/src/sources.ts).
#
# Usage: scripts/bin/update-lists.sh [-h|--help]
# Side effects: rewrites apps/extension/assets/* (committed artifacts). Review the diff,
# commit, run `make build`, then Reload the extension on chrome://extensions.

say() { printf '\n==> %s\n' "$*"; }

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '3,9p' "$0"
  exit 0
fi

cd "$(dirname "$0")/../.."

say "running filter-compiler: fetch + compile all artifacts"
pnpm --filter @avalanche/filter-compiler run compile:all

say "artifacts updated — review 'git diff apps/extension/assets', then 'make build' and reload"
