# ADR-0001: Two engines, one list source

- Date: 2026-08-25
- Status: accepted

## Context

Chrome MV3 removed blocking `webRequest`; network blocking must use `declarativeNetRequest`
(DNR), which cannot do cosmetic filtering (element hiding, procedural filters, scriptlets).
uBlock Origin is dead on Chrome; uBOL and Ghostery both split network and cosmetic concerns.

## Decision

Network blocking uses DNR static rulesets compiled at build time. Cosmetic filtering uses the
`@ghostery/adblocker` FiltersEngine (network filters stripped) serialized at build time and
queried from content scripts via the service worker. Both are compiled from the same fetched
filter lists so they never drift.

## Consequences

Enables full uBlock-grade blocking under MV3. Constrains per-site network behavior to what
dynamic rules can express (see ADR-0005). Requires a build pipeline (`packages/filter-compiler`).
