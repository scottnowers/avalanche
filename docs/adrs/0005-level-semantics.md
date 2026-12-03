# ADR-0005: Levels gate cosmetic tiers; network rulesets are global

- Date: 2026-08-25
- Status: accepted

## Context

DNR static rulesets can only be enabled/disabled globally — never per-site. uBlock Origin
Lite solved this by making its per-site modes differ on the cosmetic/scriptlet side.

## Decision

Blocking levels DORMANT / FLURRY / SNOWFALL / WHITEOUT map to: off (dynamic
`allowAllRequests` bypass) / network-only / network + specific cosmetics + scriptlets /
everything + generic cosmetics. Category rulesets are governed by global toggles. Effective
level per site resolves: per-site override → restricted (WHITEOUT) → trusted (DORMANT) →
global default.

DORMANT means no filtering at all. A site that resolves to it, either because it is trusted
or because its per-site override is DORMANT, gets a dynamic `allowAllRequests` rule covering
the site and its subdomains. The stored site policies are the source of truth:
`reconcileDynamicRules()` derives the rule set from them (`bypassHosts()` in
`site-policy.ts`) whenever they change.

## Consequences

Per-site level changes above DORMANT are instant (no DNR mutation). Only trust/untrust and
moving a site to or from DORMANT touch dynamic rules. Restricting a site forces WHITEOUT
cosmetics; it adds no network rules, since every enabled ruleset already applies. Per-site _network_ category selection is not possible — accepted MV3 limit.
