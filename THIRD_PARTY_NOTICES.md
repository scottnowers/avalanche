# Third-party notices

Avalanche's own source code is licensed under GPL-3.0-or-later (see `LICENSE`). It builds on
the work listed here. Each item keeps its own license; nothing in this file relicenses it.

Because the tracker database below is licensed for non-commercial use only, **Avalanche as
distributed here is for non-commercial use**.

## Code bundled into the built extension

| Component                                                                                                                                                                        | Use                                                  | License          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------- |
| [uBlock Origin](https://github.com/gorhill/uBlock) scriptlets, by Raymond Hill and contributors, as packaged by [`@ghostery/scriptlets`](https://github.com/ghostery/scriptlets) | Scriptlets injected into pages                       | GPL-3.0-or-later |
| [`@ghostery/adblocker`](https://github.com/ghostery/adblocker), `-content`, `-extended-selectors`, and their `@ghostery/url-parser` / `@remusao/*` dependencies                  | Cosmetic filter engine, DOM monitor, selector engine | MPL-2.0          |
| [`@ghostery/trackerdb`](https://github.com/ghostery/trackerdb) loader                                                                                                            | Reads the tracker database                           | CC BY-NC-SA 4.0  |
| [Preact](https://preactjs.com)                                                                                                                                                   | Popup and options UI                                 | MIT              |
| [tldts](https://github.com/remusao/tldts)                                                                                                                                        | Domain parsing                                       | MIT              |
| Barlow Condensed, Inter, JetBrains Mono, via [Fontsource](https://fontsource.org)                                                                                                | Interface fonts                                      | SIL OFL 1.1      |

License texts: `LICENSE` (GPL-3.0), `LICENSES/MPL-2.0.txt`, `LICENSES/OFL-1.1-*.txt` (with
each font's copyright notice). CC BY-NC-SA 4.0:
<https://creativecommons.org/licenses/by-nc-sa/4.0/legalcode>.

### Source files adapted from the Ghostery extension

These files are adapted from the
[Ghostery Browser Extension](https://github.com/ghostery/ghostery-extension), Copyright
2017-present Ghostery GmbH, and remain under **MPL-2.0**. Each carries the notice in its
header.

- `apps/extension/src/content/extended.ts`
- `apps/extension/src/content/cosmetics.ts`
- `apps/extension/src/background/cosmetic-service.ts`

## Build-time tools (not distributed in the extension)

| Tool                                                                 | Use                                 | License        |
| -------------------------------------------------------------------- | ----------------------------------- | -------------- |
| [`@adguard/tsurlfilter`](https://github.com/AdguardTeam/tsurlfilter) | Converts filter syntax to DNR rules | GPL-3.0-only   |
| esbuild, TypeScript, ESLint, Prettier, Vitest, Playwright, tsx       | Build, lint, test                   | MIT / Apache-2 |

## Data compiled into `apps/extension/assets/`

The files under `apps/extension/assets/rulesets/` and `apps/extension/assets/engines/` are
machine-converted forms of the filter lists below. They are derived works and are available
under the licenses of the lists they come from, not under Avalanche's license. The exact URL,
size and SHA-256 of each list as fetched are recorded in
`apps/extension/assets/lists.lock.json`.

| List                                     | Category    | Source                                             | License                             |
| ---------------------------------------- | ----------- | -------------------------------------------------- | ----------------------------------- |
| EasyList                                 | ads         | <https://easylist.to>                              | GPL-3.0 or CC BY-SA 3.0 (dual)      |
| uBlock filters, quick fixes, unbreak     | ads         | <https://github.com/uBlockOrigin/uAssets>          | GPL-3.0                             |
| EasyPrivacy                              | privacy     | <https://easylist.to>                              | GPL-3.0 or CC BY-SA 3.0 (dual)      |
| uBlock filters: privacy                  | privacy     | <https://github.com/uBlockOrigin/uAssets>          | GPL-3.0                             |
| Peter Lowe's Ad and tracking server list | privacy     | <https://pgl.yoyo.org/adservers/>                  | McRae GPL: free, non-commercial use |
| Fanboy's Annoyance List                  | annoyances  | <https://easylist.to>                              | CC BY 3.0                           |
| uBlock filters: annoyances               | annoyances  | <https://github.com/uBlockOrigin/uAssets>          | GPL-3.0                             |
| Online Malicious URL Blocklist (URLhaus) | malware     | <https://gitlab.com/malware-filter/urlhaus-filter> | CC0 1.0 (data from abuse.ch) / MIT  |
| uBlock filters: badware risks            | malware     | <https://github.com/uBlockOrigin/uAssets>          | GPL-3.0                             |
| EasyList Germany                         | regional-de | <https://easylist.to>                              | GPL-3.0 or CC BY-SA 3.0 (dual)      |
| Liste FR                                 | regional-fr | <https://forums.lanik.us/viewforum.php?f=91>       | CC BY-SA 3.0                        |
| EasyList Spanish, Italy, Dutch           | regional-\* | <https://easylist.to>                              | GPL-3.0 or CC BY-SA 3.0 (dual)      |
| AdGuard Japanese filter                  | regional-jp | <https://github.com/AdguardTeam/AdguardFilters>    | GPL-3.0                             |

The licenses above are as stated by each list's header or project page at the time of
writing. If you maintain one of these lists and the attribution is wrong or incomplete,
please open an issue.

### Tracker database

`apps/extension/assets/trackerdb.engine` is copied unmodified from
[`@ghostery/trackerdb`](https://github.com/ghostery/trackerdb), the
[WhoTracks.me](https://www.ghostery.com/whotracksme) tracker database by Ghostery GmbH,
licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It may not be
used for commercial purposes.

## Trademarks

_Portal_, _Aperture Science_ and _GLaDOS_ are trademarks of Valve Corporation. Avalanche is
an unofficial fan work, not affiliated with or endorsed by Valve, and includes no Valve
assets. uBlock Origin, Ghostery, AdGuard and EasyList are the names of their respective
projects; Avalanche is not affiliated with or endorsed by any of them.
