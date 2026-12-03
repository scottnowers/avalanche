# CLAUDE.md

Operating rules for Claude Code in this repo. The shared agent instructions, including the
steps for setting Avalanche up for a local user, live in AGENTS.md:

@AGENTS.md

## Claude Code specifics

- `.claude/settings.json` (tracked) denies reading secret-shaped files and runs Bitbison's
  session hook when the `bitbison` CLI is installed (see "Dependency changes" in AGENTS.md).
  The hook commands are guarded so the repo works without the CLI; do not replace them by
  re-running `bitbison init`, which adds unguarded duplicates. Personal permissions
  belong in `.claude/settings.local.json`, which is gitignored.

## Never read

- `.env`, `*.pem`, `*.key`, `credentials.json`, anything matching gitleaks patterns

## Never run without confirmation

- `rm -rf`, force-pushes, anything that deletes `apps/extension/assets/` artifacts without regenerating them

## Repo-specific rules

- `apps/extension/assets/rulesets/*.json`, `engines/*.engine`, `non-blocking-rules.json`, `trackerdb.engine`, `manifest.json`, and `lists.lock.json` are **generated** by `packages/filter-compiler` (`make update-lists`). Never edit them by hand.
- `reference/` contains gitignored clones of uBlock Origin Lite and Ghostery for study. Read from it freely; never modify or commit it.
- Filter lists are third-party content. Do not vendor list text into `src/`; lists are fetched into `.cache/` and compiled into assets.
- UI copy follows the Avalanche clinical voice (see "UI copy" in AGENTS.md): uppercase labels, no exclamation points, no emoji.

## Escalation

- Surface conflicts between user intent and these rules; do not silently comply.
