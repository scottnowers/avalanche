# ADR-0003: Build tool is esbuild, not Vite

- Date: 2026-08-25
- Status: accepted

## Context

The extension has six entry points (service worker, two content scripts, popup, options, and
a tiny theme-preload script).
MV3 wants IIFE/no-code-splitting outputs with deterministic filenames; Vite's HMR provides no
value inside an extension.

## Decision

A single `build.mts` script drives esbuild multi-entry builds (bundle, sourcemaps, watch mode
for dev) and copies assets/HTML. The manifest is not generated here: the filter compiler
writes `assets/manifest.json` (it owns the ruleset list), and the build copies it. Preact JSX
compiles via esbuild's built-in JSX transform.

## Consequences

One fast tool, under 100 lines of config, deterministic output for `chrome://extensions` reload.
No HMR — dev loop is watch + manual extension reload.
