/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Adapted from the Ghostery Browser Extension (https://github.com/ghostery/ghostery-extension),
 * src/background/adblocker/cosmetics.js.
 * Copyright (c) 2017-present Ghostery GmbH. Modifications for Avalanche by its contributors.
 */
/**
 * Cosmetic filtering service (ADR-0001). Per-category FiltersEngine blobs are
 * deserialized lazily; a small extra engine is parsed at runtime from
 * picker-created custom rules. CSS is injected from here via
 * chrome.scripting.insertCSS, scriptlets via chrome.scripting.executeScript
 * with bundled functions (MV3-safe), and procedural (extended) selectors are
 * returned to the content script for evaluation.
 */
import { FiltersEngine, type CosmeticFilter } from '@ghostery/adblocker';
import scriptlets from '@ghostery/scriptlets';
import { parse as parseDomain } from 'tldts-experimental';

import { COSMETIC_CATEGORY_IDS } from '../common/constants';
import type { ExtendedSelector, GetCosmeticsResponse } from '../common/messages';
import { loadCustomCosmetics, loadSettings, loadSitePolicies } from '../common/settings';
import { isPlainHostname, isPlainSelector } from '../common/validate';
import { resolveEffectivePolicy } from './site-policy';
import { getStoredEngine, packagedBuiltAt } from './updater';

const ENGINE_CONFIG = {
  loadNetworkFilters: false,
  loadCosmeticFilters: true,
  loadGenericCosmeticsFilters: true,
  loadExtendedSelectors: true,
  enableMutationObserver: true,
} as const;

// ---- engine loading -------------------------------------------------------

const engines = new Map<string, FiltersEngine>();
let enginesLoading: Promise<void> | null = null;
let customEngine: FiltersEngine | null = null;
let customEngineStale = true;

async function loadPackagedEngines(): Promise<void> {
  const packagedAt = await packagedBuiltAt();
  await Promise.all(
    COSMETIC_CATEGORY_IDS.map(async (id) => {
      if (engines.has(id)) return;
      try {
        // A runtime-updated engine newer than the packaged build wins.
        const stored = await getStoredEngine(id);
        if (stored && stored.builtAt > packagedAt) {
          engines.set(id, FiltersEngine.deserialize(stored.bytes));
          return;
        }
        const res = await fetch(chrome.runtime.getURL(`engines/${id}.engine`));
        const bytes = new Uint8Array(await res.arrayBuffer());
        engines.set(id, FiltersEngine.deserialize(bytes));
      } catch (err) {
        console.error(`[avalanche] failed to load engine ${id}`, err);
      }
    }),
  );
}

/** Drops the in-memory engines so the next query reloads (e.g. after update). */
export function resetEngines(): void {
  engines.clear();
  enginesLoading = null;
}

function ensureEngines(): Promise<void> {
  if (enginesLoading === null) {
    enginesLoading = loadPackagedEngines().catch((err) => {
      enginesLoading = null;
      throw err;
    });
  }
  return enginesLoading;
}

async function getCustomEngine(): Promise<FiltersEngine | null> {
  if (!customEngineStale && customEngine !== null) return customEngine;
  const custom = await loadCustomCosmetics();
  const lines: string[] = [];
  for (const [hostname, rules] of Object.entries(custom)) {
    for (const rule of rules) {
      // Picker rules are element-hiding selectors only. Anything that would
      // parse as a scriptlet or HTML filter (e.g. from an imported file) is dropped.
      if (!isPlainSelector(rule.selector) || !isPlainHostname(hostname)) continue;
      lines.push(`${hostname}##${rule.selector}`);
    }
  }
  customEngine = lines.length > 0 ? FiltersEngine.parse(lines.join('\n'), ENGINE_CONFIG) : null;
  customEngineStale = false;
  return customEngine;
}

export function invalidateCustomEngine(): void {
  customEngineStale = true;
}

// ---- scriptlet injection --------------------------------------------------

const scriptletGlobals = {};

/** documentIds we already injected scriptlets into (per SW lifetime + session). */
const injectedDocuments = new Set<string>();
const INJECTED_KEY = 'injectedScriptletDocuments';
chrome.storage.session
  .get(INJECTED_KEY)
  .then((stored) => {
    for (const id of (stored[INJECTED_KEY] as string[] | undefined) ?? []) {
      injectedDocuments.add(id);
    }
  })
  .catch(() => {});

function rememberInjectedDocument(documentId: string): void {
  injectedDocuments.add(documentId);
  if (injectedDocuments.size > 1000) {
    const oldest = injectedDocuments.values().next().value;
    if (oldest) injectedDocuments.delete(oldest);
  }
  chrome.storage.session.set({ [INJECTED_KEY]: [...injectedDocuments] }).catch(() => {});
}

interface InjectionDetails {
  tabId: number;
  frameId: number;
  documentId?: string;
}

function injectionTarget(details: InjectionDetails): chrome.scripting.InjectionTarget {
  if (details.documentId) {
    return { tabId: details.tabId, documentIds: [details.documentId] };
  }
  return { tabId: details.tabId, frameIds: [details.frameId] };
}

async function injectScriptlets(
  filters: CosmeticFilter[],
  details: InjectionDetails,
): Promise<void> {
  if (filters.length === 0) return;
  if (details.documentId) {
    if (injectedDocuments.has(details.documentId)) return;
    injectedDocuments.add(details.documentId);
  }

  const injections: Promise<chrome.scripting.InjectionResult[] | null>[] = [];
  for (const filter of filters) {
    const parsed = filter.parseScript();
    if (!parsed) continue;

    const scriptletName = `${parsed.name}${parsed.name.endsWith('.js') ? '' : '.js'}`;
    const scriptlet = (
      scriptlets as Record<string, { func: (...a: unknown[]) => void; world?: string }>
    )[scriptletName];
    if (!scriptlet) {
      console.warn('[avalanche] unknown scriptlet:', scriptletName);
      continue;
    }

    injections.push(
      chrome.scripting
        .executeScript({
          injectImmediately: true,
          world: scriptlet.world === 'ISOLATED' ? 'ISOLATED' : 'MAIN',
          target: injectionTarget(details),
          func: scriptlet.func,
          args: [scriptletGlobals, ...parsed.args.map((a) => decodeURIComponent(a))],
        })
        .catch(() => null),
    );
  }

  const results = await Promise.all(injections);
  const landedDocumentId = results.flat().find((r) => r?.documentId)?.documentId;
  if (landedDocumentId) {
    rememberInjectedDocument(landedDocumentId);
  } else if (details.documentId) {
    injectedDocuments.delete(details.documentId);
  }
}

function injectStyles(styles: string, details: InjectionDetails): void {
  if (!styles) return;
  chrome.scripting
    .insertCSS({ css: styles, origin: 'USER', target: injectionTarget(details) })
    .catch(() => {
      // Frame likely navigated away before injection landed — benign.
    });
}

// ---- main entry -----------------------------------------------------------

export interface CosmeticRequestDetails extends InjectionDetails {
  url: string;
}

export interface CosmeticConfig {
  bootstrap?: boolean;
  classes?: string[];
  ids?: string[];
  hrefs?: string[];
}

export async function injectCosmetics(
  details: CosmeticRequestDetails,
  config: CosmeticConfig,
): Promise<GetCosmeticsResponse> {
  const bootstrap = config.bootstrap === true;
  const { url } = details;
  const parsed = parseDomain(url);
  const hostname = parsed.hostname ?? '';
  const domain = parsed.domain ?? '';
  if (!hostname) return false;

  const [settings, policies] = await Promise.all([loadSettings(), loadSitePolicies()]);
  const policy = resolveEffectivePolicy(settings, policies, hostname);
  // dormant = no cosmetics at all; flurry = network-only level.
  if (policy.level === 'dormant' || policy.level === 'flurry') return false;
  const allowGenerics = policy.level === 'whiteout';

  await ensureEngines();

  const activeEngines: FiltersEngine[] = [];
  for (const id of COSMETIC_CATEGORY_IDS) {
    if (settings.categories[id] && engines.has(id)) {
      activeEngines.push(engines.get(id)!);
    }
  }
  const custom = await getCustomEngine();
  if (custom) activeEngines.push(custom);

  let allStyles = '';
  const allExtended: ExtendedSelector[] = [];
  const scriptFilters: CosmeticFilter[] = [];

  for (const engine of activeEngines) {
    const { matches } = engine.matchCosmeticFilters({
      url,
      hostname,
      domain,
      classes: config.classes,
      hrefs: config.hrefs,
      ids: config.ids,
      getInjectionRules: bootstrap,
      getExtendedRules: bootstrap,
      getRulesFromHostname: bootstrap,
      getRulesFromDOM: !bootstrap,
      callerContext: { tabId: details.tabId },
    });

    const styleFilters: CosmeticFilter[] = [];
    for (const match of matches) {
      if (match.exception !== undefined || match.filter === undefined) continue;
      if (match.filter.isScriptInject()) {
        scriptFilters.push(match.filter);
      } else {
        styleFilters.push(match.filter);
      }
    }

    const { styles, extended } = engine.injectCosmeticFilters(styleFilters, {
      url,
      injectScriptlets: bootstrap,
      injectExtended: bootstrap,
      allowGenericHides: allowGenerics,
      getBaseRules: false,
    });
    if (styles) allStyles += `\n${styles}`;
    if (extended && extended.length > 0) allExtended.push(...extended);

    // Generic (base) hiding rules only at WHITEOUT, once per frame.
    if (bootstrap && allowGenerics) {
      const { styles: baseStyles } = engine.getCosmeticsFilters({
        url,
        hostname,
        domain,
        getBaseRules: true,
        getInjectionRules: false,
        getExtendedRules: false,
        getRulesFromDOM: false,
        getRulesFromHostname: false,
      });
      if (baseStyles) allStyles += `\n${baseStyles}`;
    }
  }

  if (bootstrap) {
    void injectScriptlets(scriptFilters, details);
  }
  injectStyles(allStyles, details);

  return { extended: allExtended };
}

// ---- frame entry points ---------------------------------------------------

/** Bootstraps cosmetics for a committed http(s) frame (webNavigation.onCommitted). */
export function bootstrapFrame(
  details: chrome.webNavigation.WebNavigationTransitionCallbackDetails,
): void {
  if (!details.url.startsWith('http')) return;
  void injectCosmetics(
    {
      tabId: details.tabId,
      frameId: details.frameId,
      documentId: details.documentId,
      url: details.url,
    },
    { bootstrap: true },
  );
}

/** Answers a content script's getCosmetics request for its own frame. */
export function cosmeticsForSender(
  sender: chrome.runtime.MessageSender,
  config: CosmeticConfig,
): Promise<GetCosmeticsResponse> | false {
  if (!sender.tab?.id || sender.url === undefined) return false;
  // about:blank / srcdoc frames inherit their parent's origin.
  const localFrame = !sender.url.startsWith('http');
  return injectCosmetics(
    {
      tabId: sender.tab.id,
      frameId: sender.frameId ?? 0,
      documentId: sender.documentId,
      url: localFrame ? (sender.origin ?? sender.url) : sender.url,
    },
    config,
  );
}
