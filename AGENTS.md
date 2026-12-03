# AGENTS.md

Instructions for coding agents (and a fast orientation for humans) working in this
repository. `CLAUDE.md` imports this file.

## What this is

Avalanche is a Chrome Manifest V3 content-blocking extension. It is **sideloaded**: a user
builds it from this repository and loads the unpacked build into Chrome. It is not published
to the Chrome Web Store and must not be made to depend on store distribution, a hosted
service, or an account. See `README.md` for features and `docs/adrs/` for the decisions
behind the architecture.

## Helping a user install it

When someone asks you to set Avalanche up on their machine, do this. Every step is
non-destructive and stays inside the clone.

1. **Check prerequisites.**

   ```sh
   node --version    # need >= 22.6  (.nvmrc says 22)
   git --version
   make --version
   ```

   If Node is too old, tell the user and stop. Do not change their Node installation without
   asking; suggest `nvm install` / `fnm use` / their own version manager.

2. **Install dependencies** (needs network; fetches from the npm registry and one tarball
   from `codeload.github.com`).

   ```sh
   corepack enable
   pnpm install --frozen-lockfile
   ```

   If `corepack enable` fails on permissions, `corepack prepare pnpm@11.24.0 --activate` or
   `npm install -g pnpm@11` are alternatives; ask first. Never pass `--no-frozen-lockfile`
   to get past an install error: report the error instead.

3. **Build.**

   ```sh
   make build
   ```

   Output: `apps/extension/dist/`. No network is used. Success ends with `built → dist`.

4. **Load it into Chrome. A human has to do this part.** Chrome 137+ ignores
   `--load-extension`, so you cannot automate it. Give the user these steps and the absolute
   path to `apps/extension/dist`:
   1. Open `chrome://extensions`.
   2. Enable **Developer mode** (top right).
   3. Click **Load unpacked** and select the `dist` folder.
   4. Pin Avalanche from the extensions (puzzle piece) menu.

   On macOS, `make load` opens that page and copies the path to the clipboard.

5. **Confirm it works.** Ask the user to open any news site: the toolbar counter should
   rise, and the popup should list what was blocked. If you have a display available you can
   run the automated check instead:

   ```sh
   pnpm exec playwright install chromium --no-shell   # once
   make smoke
   ```

6. **Tell the user** that the clone must stay where it is (Chrome loads from that folder),
   that there is no auto-update, and how to update:

   ```sh
   git pull && pnpm install --frozen-lockfile && make build
   ```

   followed by the reload arrow on the Avalanche card in `chrome://extensions`.

### Troubleshooting

| Symptom                                                 | Cause and fix                                                                                                  |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `node: bad option: --experimental-strip-types`          | Node older than 22.6. Upgrade Node.                                                                            |
| `pnpm: command not found`                               | Run `corepack enable`, open a new shell.                                                                       |
| `no build at …/dist` from `make load`                   | Run `make build` first.                                                                                        |
| "Manifest file is missing or unreadable" in Chrome      | The wrong folder was selected. It must be `apps/extension/dist`, not the repository root or `apps/extension`.  |
| Extension vanished after a restart                      | The clone was moved or deleted, or `dist/` was removed. Rebuild, then Load unpacked again.                     |
| Popup shows 0 blocked on every site                     | Check the containment field toggle in the popup, and that the site is not trusted or set to DORMANT.           |
| A ruleset fails to enable (error on the extension card) | Another content blocker is using Chrome's shared static-rule pool. Disable one of them or turn off a category. |
| `make smoke` cannot find the browser                    | `pnpm exec playwright install chromium --no-shell`.                                                            |
| `make smoke` hangs or fails with no display             | It runs a headed browser. It cannot run on a headless server.                                                  |
| `make update-lists` fails with `list fetch failures`    | A list host was unreachable. Nothing was written. Retry later; do not edit the assets by hand.                 |

## Working on the code

### Commands

```sh
make bootstrap-dev   # contributor setup: deps, pre-commit, git hooks
make build           # build apps/extension/dist
make dev             # watch mode; reload the extension card after each change
make lint            # prettier --check, tsc --noEmit, eslint
make format          # prettier --write, eslint --fix
make test            # vitest, both workspaces
make smoke           # end-to-end in Playwright's Chromium (headed)
make update-lists    # refetch lists and regenerate apps/extension/assets (network)
make deps-check      # verify locked dependencies against Bitbison grants (no-op without the CLI)
```

Run `make lint test` before you say a change is done. Run `make build && make smoke` when
you touched the service worker, content scripts, manifest or build.

### Layout

- `apps/extension/src/background/` — service worker: DNR control, site policy, cosmetics,
  stats, updater
- `apps/extension/src/content/` — content scripts: cosmetics bootstrap, procedural
  selectors, element picker
- `apps/extension/src/common/` — settings schema, message types, validation, shared constants
- `apps/extension/src/ui/` — Preact popup and options page, styles
- `apps/extension/manifest.template.json` — manifest source
- `apps/extension/assets/` — **generated**, committed
- `packages/filter-compiler/src/` — list registry (`sources.ts`), fetch, DNR conversion,
  engine build, manifest generation

### Rules

- **Never hand-edit generated files.** Everything in `apps/extension/assets/` except
  `icons/` is written by `packages/filter-compiler` (`make update-lists`): `rulesets/*.json`,
  `engines/*.engine`, `non-blocking-rules.json`, `trackerdb.engine`, `manifest.json`,
  `lists.lock.json`. A pre-commit hook rejects mismatches. To change the manifest, edit
  `manifest.template.json` and regenerate.
- **Regenerating without network:** `pnpm --filter @avalanche/filter-compiler run cli compile`
  recompiles from `.cache/lists/`, which only exists after one `make update-lists`.
- **Do not delete `apps/extension/assets/` artifacts** without regenerating them, and ask
  before any `rm -rf` or force-push.
- **Filter lists are third-party content.** Do not paste list text into `src/`. Lists are
  fetched into `.cache/` and compiled into assets. A new list needs an entry in
  `packages/filter-compiler/src/sources.ts` with its license, and a row in
  `THIRD_PARTY_NOTICES.md`.
- **`reference/`** (gitignored, may be absent) holds local clones of other blockers for
  study. Read it freely; never modify or commit it. If you adapt code from it, keep that
  file under the upstream license and say so in its header, as
  `apps/extension/src/content/extended.ts` does.
- **Scriptlet trust.** Only sources marked `trusted` in `sources.ts` may use scriptlets
  flagged `requiresTrust`. The gate lives in `packages/filter-compiler/src/trust.ts` and
  `apps/extension/src/common/trust.ts`; change both together.
- **Privileged messages** are accepted only from extension pages
  (`apps/extension/src/background/main.ts`). A new message type that a content script may
  send must be added to `CONTENT_SCRIPT_MESSAGES` and must validate its payload against the
  sender.
- **No new permissions, remote code, or outbound requests** without an ADR. The extension's
  only network traffic is the list refresh in `updater.ts`.
- **Dependency changes are verified through Bitbison.** The maintainer's organization reviews
  every release the lockfile pins, and `make deps-check` (run on pre-push) fails when one is
  not covered by a grant. `.claude/settings.json` wires Bitbison's session hook, which routes
  dependency commands through the client when the `bitbison` CLI is installed.
  - With the CLI: one dependency command per call, with the reason, for example
    `bitbison run --reason "why the project needs it" -- pnpm --filter @avalanche/extension add preact@10.29.8`.
    Name exact versions. Follow the next command it prints. Never edit `pnpm-lock.yaml` by
    hand and never point pnpm at another registry to get past a refusal.
  - `bitbison grant baseline`, approvals and settings changes are a person's to run. If an
    answer needs one, say so and stop.
  - Without the CLI (an outside contributor, or someone only building the extension): the
    hook and `make deps-check` do nothing. Install with `pnpm install --frozen-lockfile`
    and do not change dependencies unless the task is about them; a pull request that
    touches `package.json` or the lockfile is reviewed by the maintainer before it merges.
- **Dependencies** are exact-pinned for anything that ships in the extension. Per-category
  engines are serialized and deserialized by `@ghostery/adblocker`, so the compiler and the
  extension must use the same version of it.
- **Do not read** `.env*`, `*.pem`, `*.key` or `credentials.json`.

### UI copy

Interface text follows the Avalanche clinical voice: a facility that is very calm about
everything.

- Labels, buttons and status lines in UPPERCASE.
- No exclamation points. No emoji.
- Dry, precise, mildly ominous. "SPECIMEN CONTAINED. IT WILL NOT BE MISSED."
- Never quote lines from the _Portal_ games or use Valve's names as product branding. The
  voice is an homage; the words are original. See the fan work disclaimer in `README.md`.

### Escalation

If what a user asks for conflicts with these rules, say so and let them decide. Do not
silently comply and do not silently refuse.
