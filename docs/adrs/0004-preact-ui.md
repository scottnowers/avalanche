# ADR-0004: Popup/options UI in Preact; picker is vanilla TS

- Date: 2026-08-25
- Status: accepted

## Context

The popup and options pages have genuinely stateful UI (live stats, expandable rows, override
scopes, tables). The element picker runs inside arbitrary hostile pages.

## Decision

Popup and options use Preact (~4KB) with a shared component library. The element picker is a
dependency-free vanilla-TS IIFE building its DOM inside a closed shadow root.

## Consequences

Componentized UI without framework weight; the picker stays self-contained and immune to page
CSS/JS interference.
