#!/usr/bin/env bash
set -euo pipefail
#
# check-artifacts.sh — pre-commit guard: generated assets must come from filter-compiler,
# never hand edits. Verifies the lock file's artifact hashes match the files in the working tree.
#
# Usage: invoked by pre-commit; manual: scripts/bin/check-artifacts.sh

cd "$(git rev-parse --show-toplevel)"
LOCK="apps/extension/assets/lists.lock.json"

# Nothing to check until the first compile has produced a lock file.
[[ -f "$LOCK" ]] || exit 0

# macOS ships shasum; most Linux distributions ship sha256sum.
sha256() {
  if command -v sha256sum >/dev/null; then sha256sum "$1" | awk '{print $1}'
  else shasum -a 256 "$1" | awk '{print $1}'; fi
}

fail=0
while IFS=$'\t' read -r file expected; do
  [[ -f "$file" ]] || continue
  actual=$(sha256 "$file")
  if [[ "$actual" != "$expected" ]]; then
    echo "ARTIFACT MISMATCH: $file was not produced by filter-compiler (run 'make update-lists')" >&2
    fail=1
  fi
done < <(node -e '
  const lock = require("./apps/extension/assets/lists.lock.json");
  for (const [file, sha] of Object.entries(lock.artifacts ?? {})) {
    console.log(`apps/extension/assets/${file}\t${sha}`);
  }
')

exit "$fail"
