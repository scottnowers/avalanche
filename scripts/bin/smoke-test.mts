/**
 * End-to-end smoke test: launches Playwright's bundled Chromium with the built
 * extension, serves a local page that references known tracker/ad URLs, and
 * asserts that Avalanche blocks them, counts them, injects cosmetics, applies
 * per-site bypass rules, and renders its UI.
 *
 * Needs a display and the test browser: pnpm exec playwright install chromium --no-shell
 *
 * Run: node --experimental-strip-types scripts/bin/smoke-test.mts
 */
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, '..', '..', 'apps', 'extension', 'dist');

const PAGE = `<!doctype html>
<html><head><title>Avalanche smoke</title></head>
<body>
  <h1>specimen chamber</h1>
  <div class="adsbygoogle-box" id="generic-ad">generic ad div</div>
  <div id="tracker-results"></div>
  <script>
    window.__results = {};
    function probe(name, url) {
      return fetch(url, { mode: 'no-cors' })
        .then(() => { window.__results[name] = 'loaded'; })
        .catch(() => { window.__results[name] = 'blocked'; });
    }
    window.__done = Promise.all([
      probe('doubleclick', 'https://securepubads.g.doubleclick.net/tag/js/gpt.js'),
      probe('gtm', 'https://www.googletagmanager.com/gtag/js?id=G-XXXX'),
      probe('facebook', 'https://connect.facebook.net/en_US/fbevents.js'),
      probe('benign', location.origin + '/benign.js'),
    ]);
  </script>
</body></html>`;

async function main(): Promise<void> {
  const server = createServer((req, res) => {
    if (req.url === '/benign.js') {
      res.writeHead(200, { 'content-type': 'application/javascript' });
      res.end('// benign');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(PAGE);
  });
  await new Promise<void>((resolve) => server.listen(18734, resolve));

  // NOTE: Google-branded Chrome ignores --load-extension since v137, and MV3
  // service workers do not start in headless mode — so this runs Playwright's
  // bundled Chromium, headed, positioned off-screen. Real usage sideloads via
  // chrome://extensions → Load unpacked, which still works everywhere.
  const context = await chromium.launchPersistentContext('', {
    headless: false,
    args: [
      `--disable-extensions-except=${dist}`,
      `--load-extension=${dist}`,
      '--window-position=-2400,-2400',
    ],
  });

  const failures: string[] = [];
  const check = (name: string, ok: boolean, detail = ''): void => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
    if (!ok) failures.push(name);
  };

  try {
    // 1. Service worker comes up.
    let [sw] = context.serviceWorkers();
    sw ??= await context.waitForEvent('serviceworker', { timeout: 15_000 });
    check('service worker started', sw !== undefined, sw?.url());
    const extensionId = new URL(sw.url()).hostname;

    // Give the SW a moment to enable rulesets on first install.
    await new Promise((r) => setTimeout(r, 1500));

    // 2. Tracker requests are blocked; benign requests are not.
    const page = await context.newPage();
    await page.goto('http://localhost:18734/', { waitUntil: 'load' });
    await page.evaluate(() => (window as { __done?: Promise<unknown> }).__done);
    const results = await page.evaluate(
      () => (window as unknown as { __results: Record<string, string> }).__results,
    );
    check('doubleclick blocked', results.doubleclick === 'blocked', results.doubleclick);
    check('googletagmanager blocked', results.gtm === 'blocked', results.gtm);
    check('facebook pixel blocked', results.facebook === 'blocked', results.facebook);
    check('benign request allowed', results.benign === 'loaded', results.benign);

    // 3. Popup renders.
    const popup = await context.newPage();
    await popup.goto(`chrome-extension://${extensionId}/popup/index.html`);
    await popup.waitForSelector('.popup-header', { timeout: 5_000 });
    const brand = await popup.textContent('.popup-header');
    check('popup renders wordmark', brand?.includes('AVALANCHE') === true);

    // 4. Tab state: the tab's URL is readable through host permissions alone
    // (no "tabs" permission), and the blocked requests were counted.
    const tabState = await popup.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: 'http://localhost/*' });
      if (tab?.id === undefined) return null;
      return chrome.runtime.sendMessage({ type: 'getTabState', tabId: tab.id });
    });
    check('tab hostname resolved', tabState?.hostname === 'localhost', tabState?.hostname);
    check('blocked requests counted', tabState?.blocked >= 3, `${tabState?.blocked} counted`);

    // 5. Options page renders with filter list rows, and nothing trips the CSP
    // (the theme preload must be an external script).
    const options = await context.newPage();
    const cspErrors: string[] = [];
    options.on('console', (msg) => {
      if (msg.type() === 'error' && msg.text().includes('Content Security Policy')) {
        cspErrors.push(msg.text());
      }
    });
    await options.goto(`chrome-extension://${extensionId}/options/index.html`);
    await options.waitForSelector('.rail nav button', { timeout: 5_000 });
    const preload = await options.evaluate(async () => {
      const tag = document.querySelector('script[src="../theme-preload.js"]');
      return tag !== null && (await fetch('../theme-preload.js')).ok;
    });
    check('theme preload script loads', preload);
    check('no CSP violations on options page', cspErrors.length === 0, cspErrors[0]);

    // 6. A site set to DORMANT gets a network bypass rule; clearing it removes the rule.
    const bypassRules = (): Promise<number> =>
      sw.evaluate(async () => {
        const rules = await chrome.declarativeNetRequest.getDynamicRules();
        return rules.filter((r) => r.condition.requestDomains?.includes('localhost')).length;
      });
    const setLevel = (level: string | null): Promise<unknown> =>
      options.evaluate(
        (lvl) =>
          chrome.runtime.sendMessage({ type: 'setSiteLevel', hostname: 'localhost', level: lvl }),
        level,
      );
    await setLevel('dormant');
    check('DORMANT site gets a bypass rule', (await bypassRules()) === 1);
    await setLevel(null);
    check('clearing the override removes it', (await bypassRules()) === 0);

    // 7. Pages cannot send privileged messages: only the two content-script types are served.
    const fromPage = await sw.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: 'http://localhost/*' });
      const [result] = await chrome.scripting.executeScript({
        target: { tabId: tab!.id! },
        func: () =>
          chrome.runtime
            .sendMessage({ type: 'setGlobalEnabled', enabled: false })
            .then((r) => r ?? null),
      });
      const stored = await chrome.storage.local.get('settings');
      return { reply: result?.result ?? null, enabled: stored.settings?.enabled ?? true };
    });
    check(
      'content-script context cannot disable blocking',
      fromPage.reply === null && fromPage.enabled === true,
    );
    await options.click('.rail nav button:nth-child(2)');
    const listRows = await options.locator('.list-row').count();
    check('options lists all categories', listRows === 10, `${listRows} rows`);

    // 8. WHITEOUT generic cosmetics hide .adsbygoogle-box (set global level, reload page).
    await sw.evaluate(async () => {
      const stored = await chrome.storage.local.get('settings');
      const settings = stored.settings ?? {};
      settings.globalLevel = 'whiteout';
      await chrome.storage.local.set({ settings });
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const hidden = await page.evaluate(() => {
      const el = document.getElementById('generic-ad');
      return el ? getComputedStyle(el).display === 'none' : false;
    });
    check('generic cosmetic hides .adsbygoogle-box at WHITEOUT', hidden);
  } finally {
    await context.close();
    server.close();
  }

  if (failures.length > 0) {
    console.error(`\n${failures.length} smoke check(s) failed`);
    process.exit(1);
  }
  console.log('\nALL SMOKE CHECKS PASSED — science continues.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
