# ADR-0002: DNR converter is @adguard/tsurlfilter

- Date: 2026-08-25
- Status: accepted

## Context

Filter lists (EasyList syntax) must be converted to DNR rule JSON at build time. Candidates:
`@adguard/tsurlfilter` (DeclarativeConverter, powers AdGuard MV3), `@ghostery/urlfilter2dnr`,
`@eyeo/abp2dnr`, or prebuilt `@adguard/dnr-rulesets` (wrong lists, no category control).

## Decision

Use `@adguard/tsurlfilter`'s DeclarativeConverter, pinned to an exact version, wrapped behind
our own `convertList()` interface in `packages/filter-compiler/src/convert-dnr.ts` so the
converter can be swapped in one file. `@ghostery/urlfilter2dnr` is the intended fallback; it
has not been wired up or tested.

## Consequences

Production-proven conversion with limit/error reporting. Risk of API churn between majors is
contained by the pin + wrapper: tsurlfilter v6 dropped the converter, so the pin stays on
5.x until a replacement is chosen. The converter is build-time only and never ships in the
extension.
