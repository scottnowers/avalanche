#!/usr/bin/env bash
set -euo pipefail
#
# bootstrap-dev.sh — install all tooling needed to develop Avalanche on a fresh machine.
#
# Usage: scripts/bin/bootstrap-dev.sh [-h|--help]
# Requires: git, bash, node >= 22.6. Installs: pnpm (via corepack), workspace deps, pre-commit, git hooks.
# Building and loading the extension only needs `pnpm install`; this script adds the contributor tooling.
# Side effects: enables corepack shims, writes .git/hooks symlinks, installs pre-commit hooks.
# Idempotent — safe to run twice.

say() { printf '\n==> %s\n' "$*"; }

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  sed -n '3,10p' "$0"
  exit 0
fi

say "checking prerequisites"
for cmd in git node; do
  command -v "$cmd" >/dev/null || { echo "missing: $cmd" >&2; exit 1; }
done
# 22.6 is the first release with --experimental-strip-types, which the build uses.
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 6) ? 0 : 1)' \
  || { echo "node >= 22.6 required (found $(node --version))" >&2; exit 1; }

say "enabling pnpm via corepack"
corepack enable >/dev/null 2>&1 || true
corepack prepare pnpm@11.24.0 --activate

say "installing workspace dependencies"
pnpm install --frozen-lockfile

say "installing pre-commit"
if ! command -v pre-commit >/dev/null; then
  if command -v brew >/dev/null; then brew install pre-commit
  elif command -v pipx >/dev/null; then pipx install pre-commit
  else echo "install pre-commit (https://pre-commit.com/#install), then re-run" >&2; exit 1; fi
fi
pre-commit install

say "installing repo git hooks"
make install-hooks

say "done — run 'make build', then load apps/extension/dist via chrome://extensions (see README)"
say "for 'make smoke': pnpm exec playwright install chromium --no-shell"
