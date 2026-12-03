#!/usr/bin/env bash
set -euo pipefail
#
# deps-check.sh — dependency verification gate. Checks every release pnpm-lock.yaml pins
# against the maintainer's Bitbison organization: a release no grant covers fails the check.
#
# Usage: scripts/bin/deps-check.sh [-h|--help]   (also: make deps-check; runs on pre-push)
# Bitbison is the maintainer's package-review service. Without its CLI this is a no-op, so
# people who only build and sideload the extension are not blocked. Set
# AVALANCHE_REQUIRE_BITBISON=1 to make a missing CLI an error (CI, maintainers).

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '3,10p' "$0"
  exit 0
fi

cd "$(dirname "$0")/../.."

if ! command -v bitbison >/dev/null 2>&1; then
  if [[ "${AVALANCHE_REQUIRE_BITBISON:-0}" == "1" ]]; then
    echo "deps-check: bitbison CLI not found and AVALANCHE_REQUIRE_BITBISON=1" >&2
    exit 1
  fi
  echo "deps-check: bitbison CLI not installed — skipped (dependency review happens on the maintainer's side)"
  exit 0
fi

# Exits 2 when any locked release is uncovered, naming each and what settles it.
exec bitbison check
