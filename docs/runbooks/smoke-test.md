# smoke-test

## Automated

```sh
make build
make smoke
```

Runs `scripts/bin/smoke-test.mts`: launches Playwright's bundled Chromium (headed,
off-screen — Google-branded Chrome ignores `--load-extension` since v137, and MV3 service
workers do not start in headless mode) with the built extension and asserts:

1. the service worker registers;
2. known tracker URLs (doubleclick, googletagmanager, facebook pixel) are blocked while a
   benign same-origin request loads;
3. the popup renders;
4. the tab's hostname resolves and the blocked requests were counted;
5. the theme preload script loads and the options page raises no CSP violation;
6. setting a site to DORMANT adds a bypass rule, and clearing the override removes it;
7. a content-script context cannot send privileged messages;
8. the options page lists all 10 filter categories;
9. at WHITEOUT, a DOM-driven generic cosmetic (`.adsbygoogle-box`) is hidden.

It needs a display (it will not run in a headless CI job) and network access.

First run needs `pnpm exec playwright install chromium --no-shell`.

## Manual checklist (real Chrome)

Load `apps/extension/dist/` via chrome://extensions → Developer mode → Load unpacked, then:

- Visit an ad-heavy news site: badge count rises; popup shows the specimen manifest grouped
  by category with organization names.
- YouTube: plays without pre-roll ads on most videos (scriptlets working).
- Trust a site from the popup → reload → badge empty, content unblocked; revoke restores.
- Restrict a site → badge turns dark orange, generic cosmetics apply.
- Change the containment level per-site; RESET returns to the global default.
- Set a site to DORMANT → reload → its trackers load (network bypass); RESET restores blocking.
- Options → SETTINGS → EXPORT, trust a new site, IMPORT the file: the site list reverts and
  blocking on the removed site resumes without reinstalling.
- Element picker on a shadow-DOM-heavy site (e.g. reddit.com): lock, widen scope, PREVIEW,
  CONTAIN; rule appears under options → MY FILTERS and survives reload.
- Toggle GLADOS MODE in settings; popup and options both go dark, no flash of light theme.
- Options → FILTER LISTS → UPDATE COSMETICS NOW completes with an advisory banner.
