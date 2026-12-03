#!/usr/bin/env bash
set -euo pipefail
#
# load-extension.sh — help load the built extension into Chrome.
#
# NOTE: Google-branded Chrome ignores --load-extension since v137, so the
# extension must be loaded manually ONCE per profile via chrome://extensions →
# Developer mode → Load unpacked. After that, "Reload" picks up new builds.
#
# Usage: scripts/bin/load-extension.sh [-h|--help]

say() { printf '\n==> %s\n' "$*"; }

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '3,10p' "$0"
  exit 0
fi

cd "$(dirname "$0")/../.."
DIST="$PWD/apps/extension/dist"
[[ -f "$DIST/manifest.json" ]] || { echo "no build at $DIST — run 'make build' first" >&2; exit 1; }

say "extension built at: $DIST"
say "opening chrome://extensions — enable Developer mode, click 'Load unpacked', pick the dist dir above"
say "(already loaded? just hit the Reload arrow on the Avalanche card)"

# Convenience only, and macOS only: elsewhere, open chrome://extensions yourself.
if command -v pbcopy >/dev/null; then
  printf '%s' "$DIST" | pbcopy && say "dist path copied to clipboard"
fi
if [[ "$(uname -s)" == "Darwin" ]]; then
  open -a "Google Chrome" "chrome://extensions" 2>/dev/null || true
else
  say "open chrome://extensions in Chrome to continue"
fi
