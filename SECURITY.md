# Security

Avalanche is a personal, sideloaded extension with no releases. Only the current `main`
branch is supported. Fixes land there; you get them by pulling and rebuilding.

## Reporting a vulnerability

Please report privately through GitHub: **Security → Report a vulnerability** on
<https://github.com/scottnowers/avalanche>. Do not open a public issue for something
exploitable.

This is maintained in spare time, so expect an acknowledgement within about a week rather
than a day. Useful reports include the commit you built, your Chrome version and a minimal
reproduction.

A problem in a filter list (a bad rule, a list host serving something unexpected) should
also go to that list's maintainers; a problem in a dependency, to that project.

## What the extension is trusted with

Avalanche holds host access to every http(s) site. It can block and allow requests, inject
CSS into pages, and run scriptlets in a page's main world. A content blocker cannot do its
job with less.

## Design choices that limit the damage

- **No remote code.** Everything that executes ships in the build. No `eval`, no
  `new Function`, no remotely hosted scripts. The manifest keeps Chrome's default MV3 content
  security policy.
- **Filter lists are data, and treated as untrusted.** They choose which _bundled_ scriptlets
  run and with what arguments. Scriptlets flagged `requiresTrust` upstream (the ones that can
  rewrite responses, set cookies, click elements) are accepted only from uBlock Origin's own
  lists and are stripped from every other list, both at build time and in the daily refresh.
- **One kind of outbound request.** The daily cosmetic refresh GETs the list URLs recorded in
  the packaged `lists.lock.json`, without credentials, for enabled categories only, with a
  size cap. Nothing is ever uploaded.
- **Privileged messages come from extension pages only.** Content scripts run inside web
  pages, so the service worker accepts just two message types from them: a request for the
  frame's own cosmetics, and a picker rule, which must be a plain element-hiding selector for
  the sender's own hostname.
- **Imported settings are rebuilt field by field**, not stored as given.
- **Nothing is web-accessible**, so pages cannot probe for the extension's files.
- **Reviewed dependencies.** Every release the lockfile pins is checked against the
  maintainer's Bitbison organization, which builds and analyzes packages before they are
  granted. `make deps-check` fails on an uncovered release and runs on every push from the
  maintainer's machine.
- **Pinned supply chain.** The lockfile is committed and installs use `--frozen-lockfile`;
  everything that ships in the extension is pinned to an exact version or commit; only
  esbuild may run an install script; CI actions and pre-commit hooks are pinned by commit.

## Known limitations

- **Trust on first use for lists.** `lists.lock.json` records the hash of each list as
  fetched; there is nothing to verify a list against beforehand. A compromised list host
  could ship hostile (non-trusted-scriptlet) filters: over-blocking, hiding page content, or
  misusing an ordinary scriptlet. This is the same exposure every list-based blocker has.
- **The cosmetic refresh is not hash-checked**, for the same reason: lists change daily by
  design.
- **`@ghostery/scriptlets` is consumed from GitHub**, pinned to a commit with an integrity
  hash, because it is not published to the npm registry.
- **Development tooling has open advisories** in transitive dependencies of ESLint, Vitest
  and the build-time filter converter (for example `cross-spawn`, `js-yaml`, `vite`). None of
  that code is bundled into the extension; it runs on a developer's machine during lint, test
  and list compilation. Run `pnpm audit` for the current list.
- **Statistics use a debug-only Chrome API** (`declarativeNetRequest.onRuleMatchedDebug`),
  available only to unpacked extensions.
- **A compromised renderer process** can impersonate a content script. It is limited to the
  two message types above.
