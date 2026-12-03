# AVALANCHE

Containment protocols for the modern web.

Avalanche is a content-blocking extension for Chrome, built on Manifest V3. It blocks ads,
trackers, malware domains and page annoyances, in the spirit of uBlock Origin, with
Ghostery-style per-site controls and tracker attribution.

**Avalanche is sideloaded.** It is not in the Chrome Web Store and is not intended to be. You
build it from this repository and load the result into Chrome yourself. There are no
releases, no installer and no auto-update. This is a personal project, shared in case it is
useful or interesting to someone else.

> Unofficial fan work. The visual style and deadpan copy are a tribute to the _Portal_ games,
> made by a fan for fun. Avalanche is not affiliated with, sponsored by, or endorsed by Valve
> Corporation. See [Fan work disclaimer](#fan-work-disclaimer).

## Contents

- [What it does](#what-it-does)
- [What it does not do](#what-it-does-not-do)
- [Install](#install)
- [Updating](#updating)
- [Using it](#using-it)
- [How it works](#how-it-works)
- [Permissions](#permissions)
- [Privacy](#privacy)
- [Development](#development)
- [Licensing](#licensing)
- [Fan work disclaimer](#fan-work-disclaimer)

## What it does

- **Network blocking.** Ten `declarativeNetRequest` static rulesets, compiled ahead of time
  from EasyList, EasyPrivacy, uBlock Origin's filters, Peter Lowe's list, Fanboy's Annoyance
  List, URLhaus and six regional lists.
- **Cosmetic filtering.** Element hiding, procedural selectors (`:has()`, `:has-text()` and
  friends) and scriptlets, served by per-category `@ghostery/adblocker` engines.
- **Four containment levels**, set globally and overridable per site:

  | Level    | Network blocking | Site-specific cosmetics + scriptlets | Generic cosmetics |
  | -------- | ---------------- | ------------------------------------ | ----------------- |
  | DORMANT  | off              | off                                  | off               |
  | FLURRY   | on               | off                                  | off               |
  | SNOWFALL | on               | on                                   | off               |
  | WHITEOUT | on               | on                                   | on                |

  SNOWFALL is the default.

- **Per-site rules.** Trust a site (no filtering, including its subdomains) or restrict it
  (forced WHITEOUT).
- **Filter categories.** Ads, privacy, annoyances and malware protection are on by default.
  Regional lists for Germany, France, Spain, Italy, the Netherlands and Japan are off by
  default. Each toggle governs both the network rules and the cosmetics of its category.
- **Statistics.** Blocked requests per tab, grouped by category and organization using the
  WhoTracks.me tracker database, plus lifetime totals. All local.
- **Element picker.** Point at an element, widen or narrow the selection, preview, then hide
  it for the session (ZAP) or permanently (CONTAIN). Saved rules are listed under MY FILTERS.
- **Cosmetic rules refresh daily** without rebuilding. Network rules change only when you
  rebuild (see [Updating](#updating)).
- **Settings export and import** as JSON, and a dark theme.

## What it does not do

Know these before relying on it:

- **No `$redirect` resources, HTML filtering or CSP filters.** Filters that need them are
  skipped at compile time. Some anti-adblock countermeasures that uBlock Origin defeats will
  get through.
- **No hand-written filter rules.** The only custom rules are the ones the element picker
  creates. There are no custom network rules.
- **No request logger.**
- **No per-site choice of categories.** Chrome only enables static rulesets globally.
- **Network rules are frozen at build time.** A list fix published today reaches you when you
  next run `make update-lists` and rebuild.
- **Chrome only.** Developed and tested on Chrome 121+ on macOS. Other Chromium browsers may
  work; none are tested. Firefox is not supported.
- **Statistics need an unpacked install.** They rely on a Chrome API
  (`onRuleMatchedDebug`) that only exists for unpacked extensions. This is one reason the
  extension is sideload-only. Blocking itself does not depend on it.

## Install

### Requirements

- Chrome 121 or newer
- [Node.js](https://nodejs.org) 22.6 or newer (`.nvmrc` is provided)
- [pnpm](https://pnpm.io) 11, via Corepack, which ships with Node
- `make` and `bash` (macOS and Linux have both; on Windows use WSL)

### Build

```sh
git clone https://github.com/scottnowers/avalanche.git
cd avalanche
corepack enable
pnpm install --frozen-lockfile
make build
```

This produces the unpacked extension in `apps/extension/dist/`. The compiled filter rules are
committed to the repository, so the build itself downloads nothing and takes a second or two.

### Load into Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked**.
4. Choose the `apps/extension/dist` folder inside your clone.
5. Pin Avalanche from the extensions menu so the toolbar counter is visible.

On macOS, `make load` opens the extensions page and copies the `dist` path to the clipboard.
It cannot load the extension for you: Chrome 137 and later ignore the `--load-extension`
flag.

Keep the clone where it is. Chrome loads the extension from that folder every time it starts.
If you move or delete it, the extension disappears.

Chrome may show a "Disable developer mode extensions" prompt at startup. That is expected for
any sideloaded extension.

## Updating

There is no auto-update. To pick up new code and newer filter lists from this repository:

```sh
git pull
pnpm install --frozen-lockfile
make build
```

Then click the reload arrow on the Avalanche card in `chrome://extensions`.

To refresh the filter lists yourself, without waiting for this repository to do it:

```sh
make update-lists   # refetch 17 lists, recompile rulesets + engines, rewrite the lock file
make build
```

`make update-lists` needs network access and rewrites the generated files under
`apps/extension/assets/`.

## Using it

- **Toolbar popup.** Blocked count for the page, what was blocked and by whom, the
  containment level for this site, TRUST SITE, RESTRICT SITE and the element picker. Most
  changes need a page reload; the popup offers one.
- **Control panel** (the options page). Dashboard, filter list toggles, site rules, your
  picker rules, and settings.
- **A site is broken.** Lower its level to FLURRY from the popup. If it is still broken, set
  it to DORMANT or trust it. If that fixes it, a filter list is at fault rather than you.

## How it works

```
filter lists ──► packages/filter-compiler ──► apps/extension/assets/   (committed)
 (17 sources)       make update-lists            rulesets/*.json        DNR network rules
                                                 engines/*.engine       cosmetic engines
                                                 trackerdb.engine       tracker attribution
                                                 lists.lock.json        sources + hashes
                                                        │
                                                        ▼  make build (esbuild)
                                                 apps/extension/dist/   load this in Chrome
```

- **Two engines, one list source.** Chrome's `declarativeNetRequest` does the network
  blocking from static rulesets. A separate cosmetic-only engine per category answers "what
  should be hidden or injected on this page". Both are compiled from the same list text.
  ([ADR-0001](docs/adrs/0001-dual-engine.md))
- **Conversion.** `@adguard/tsurlfilter` converts filter syntax to DNR rules at compile time.
  It never ships in the extension. ([ADR-0002](docs/adrs/0002-dnr-converter-tsurlfilter.md))
- **Service worker.** Applies ruleset toggles, maintains the per-site bypass rules, injects
  CSS and scriptlets through `chrome.scripting`, counts blocked requests and refreshes the
  cosmetic engines daily.
- **Content script.** Asks the service worker for the page's cosmetics, watches the DOM for
  new elements, and evaluates procedural selectors.
- **Levels** gate the cosmetic side; DORMANT and trusted sites additionally get an
  `allowAllRequests` rule. ([ADR-0005](docs/adrs/0005-level-semantics.md))
- **Scriptlet trust.** Scriptlets that can rewrite responses, set cookies or click elements
  are only honoured from uBlock Origin's own lists, as uBlock Origin itself does.
- **Committed artifacts.** The compiled rules are in git so a clone builds offline and list
  changes are reviewable. ([ADR-0006](docs/adrs/0006-committed-artifacts.md))

**Rule budget.** The default categories enable about 153,000 static rules. Chrome guarantees
an extension 30,000 and lets it draw the rest from a pool of 300,000 shared by all installed
extensions. If you run other large content blockers alongside Avalanche, some rulesets may
fail to enable.

Repository layout:

| Path                        | Contents                                                       |
| --------------------------- | -------------------------------------------------------------- |
| `apps/extension/`           | The extension: service worker, content scripts, popup, options |
| `apps/extension/assets/`    | Generated rulesets, engines, manifest and lock file            |
| `packages/filter-compiler/` | Build-time CLI: fetch lists, compile rulesets and engines      |
| `docs/adrs/`                | Architecture decision records                                  |
| `docs/runbooks/`            | Smoke-test procedure                                           |
| `scripts/`                  | Bootstrap, list update, artifact check, smoke test, git hooks  |

## Permissions

| Permission                      | Why                                                                       |
| ------------------------------- | ------------------------------------------------------------------------- |
| `declarativeNetRequest`         | Block network requests with static and dynamic rules                      |
| `declarativeNetRequestFeedback` | Count which rules matched, for the statistics                             |
| `scripting`                     | Inject hiding CSS and scriptlets; start the element picker                |
| `webNavigation`                 | Apply cosmetics as early as possible when a frame commits                 |
| `storage`                       | Settings, site rules, picker rules, statistics                            |
| `alarms`                        | Schedule the daily cosmetic-rule refresh                                  |
| Host access to all http(s) URLs | A content blocker has to act on every site; also reads the active tab URL |

No `tabs` permission, no web-accessible resources, no remote code, no `eval`.

## Privacy

- No telemetry, analytics, accounts or remote configuration.
- Statistics, settings and rules are stored locally in the browser profile and never leave
  it.
- The only requests the extension makes on its own are plain, cookieless GETs of the filter
  lists for the categories you have enabled, once a day or when you press UPDATE COSMETICS
  NOW. The hosts are `easylist.to`, `easylist-downloads.adblockplus.org`,
  `ublockorigin.github.io`, `pgl.yoyo.org`, `secure.fanboy.co.nz` and `filters.adtidy.org`.
  Those hosts see your IP address, as any website does.

## Development

```sh
make bootstrap-dev   # pnpm, dependencies, pre-commit and git hooks
make dev             # rebuild on change (reload the extension card afterwards)
make lint            # prettier, tsc, eslint
make test            # unit tests (vitest)
make smoke           # end-to-end test in Playwright's Chromium; needs a display
make deps-check      # dependency review gate (maintainers; skipped without the Bitbison CLI)
make help            # everything else
```

`make smoke` needs a one-time `pnpm exec playwright install chromium --no-shell`.

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Coding agents: see [AGENTS.md](AGENTS.md).
Security reports: see [SECURITY.md](SECURITY.md).

## Licensing

Avalanche's own source code is licensed under the
[GNU General Public License v3.0 or later](LICENSE).

The project as a whole is for **non-commercial use**: it bundles data that is licensed for
non-commercial use only.

- The built extension includes uBlock Origin's scriptlets (GPL-3.0), Ghostery's adblocker
  library (MPL-2.0) and the WhoTracks.me tracker database (CC BY-NC-SA 4.0).
- A few source files are adapted from the Ghostery extension and remain under MPL-2.0; each
  says so in its header.
- The compiled rulesets and engines under `apps/extension/assets/` are derived from
  third-party filter lists and keep those lists' licenses.

[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) has the full list, with sources and
licenses. Avalanche would not exist without that work.

## Fan work disclaimer

Avalanche's look and voice are a fan's homage to Valve's _Portal_ series: the clinical tone,
the blue and orange accents, the dark theme named after a certain facility AI. It is done
for fun.

- Avalanche is not affiliated with, sponsored by, or endorsed by Valve Corporation.
- _Portal_, _Aperture Science_ and _GLaDOS_ are trademarks of Valve Corporation. They are
  mentioned here only to say what the homage is to. Avalanche does not use them as its own
  branding.
- No Valve assets are included. The icon, the artwork and all interface text are original,
  and the fonts are open-source (SIL OFL).

If you are a rights holder and something here concerns you, please open an issue and it will
be changed.
