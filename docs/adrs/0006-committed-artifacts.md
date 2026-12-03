# ADR-0006: Compiled filter artifacts are committed

- Date: 2026-08-25
- Status: accepted

## Context

DNR rulesets, the cosmetic engine blobs, and the tracker database are derived from third-party
lists fetched over the network. Builds should be reproducible offline, and list churn should
be reviewable.

## Decision

`apps/extension/assets/` (rulesets JSON, `engines/*.engine`, `non-blocking-rules.json`,
`trackerdb.engine`, `manifest.json`, `lists.lock.json`) is committed. `make update-lists` is the only sanctioned writer; a pre-commit guard verifies
artifact hashes against the lock file.

## Consequences

After `pnpm install`, `make build` needs no network and no list fetch: a fresh clone builds
a working extension. Git history shows exactly when list updates landed. Repo size grows by
roughly 30 MB of artifacts per refresh — acceptable for a small sideloaded tool, and the
reason list refreshes are committed deliberately rather than on a schedule.

The artifacts are derived from third-party lists and keep those lists' licenses; see
`THIRD_PARTY_NOTICES.md`.
