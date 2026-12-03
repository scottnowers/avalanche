/**
 * Per-tab blocked-request stats via onRuleMatchedDebug (unpacked-only API —
 * capability-gated so blocking still works if it disappears). Counters live in
 * memory, are mirrored to storage.session to survive SW suspends, and feed the
 * badge plus lifetime totals.
 */
import { parse as parseDomain } from 'tldts-experimental';

import type { CategoryStats, TabState, TrackerRow } from '../common/messages';
import { loadLifetimeStats, loadSettings, saveLifetimeStats } from '../common/settings';
import { attributeDomain } from './trackerdb-service';

interface TabCounters {
  hostname: string | null;
  blocked: number;
  /** blocked request domain → {count, category, organization}. */
  domains: Record<string, { count: number; category: string; organization: string | null }>;
}

const tabs = new Map<number, TabCounters>();
const SESSION_KEY = 'tabStats';

let restored = false;
async function restore(): Promise<void> {
  if (restored) return;
  restored = true;
  try {
    const stored = await chrome.storage.session.get(SESSION_KEY);
    const data = stored[SESSION_KEY] as Record<string, TabCounters> | undefined;
    if (data) {
      for (const [tabId, counters] of Object.entries(data)) {
        if (!tabs.has(Number(tabId))) tabs.set(Number(tabId), counters);
      }
    }
  } catch {
    // session storage unavailable — stats just start empty
  }
}

let persistTimer: ReturnType<typeof setTimeout> | null = null;
function schedulePersist(): void {
  persistTimer ??= setTimeout(() => {
    persistTimer = null;
    chrome.storage.session
      .set({ [SESSION_KEY]: Object.fromEntries(tabs.entries()) })
      .catch(() => {});
  }, 500);
}

// Badge colors: dark blue for system state, dark orange for a restricted site.
const BADGE_BLUE = '#1A6FA0';
const BADGE_ORANGE = '#B85E1A';

async function updateBadge(tabId: number): Promise<void> {
  const settings = await loadSettings();
  const counters = tabs.get(tabId);
  const count = counters?.blocked ?? 0;
  const text = !settings.badgeEnabled || count === 0 ? '' : count > 999 ? '1K+' : String(count);
  try {
    await chrome.action.setBadgeText({ tabId, text });
    if (text) {
      await chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_BLUE });
      await chrome.action.setBadgeTextColor({ tabId, color: '#FFFFFF' });
    }
    await chrome.action.setTitle({
      tabId,
      title: count > 0 ? `Avalanche — ${count} blocked on this page` : 'Avalanche',
    });
  } catch {
    // tab gone — ignore
  }
}

/** Marks the restricted state on the badge (orange), called from main. */
export async function markRestrictedBadge(tabId: number, restricted: boolean): Promise<void> {
  if (!restricted) return;
  try {
    await chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_ORANGE });
  } catch {
    // tab gone
  }
}

let nonBlocking: Promise<Map<string, Set<number>>> | null = null;
function nonBlockingRules(): Promise<Map<string, Set<number>>> {
  nonBlocking ??= fetch(chrome.runtime.getURL('non-blocking-rules.json'))
    .then((res) => res.json() as Promise<Record<string, number[]>>)
    .then((data) => new Map(Object.entries(data).map(([id, ids]) => [id, new Set(ids)])))
    .catch(() => new Map());
  return nonBlocking;
}

let lifetimeDirty = false;
let lifetimeTimer: ReturnType<typeof setInterval> | null = null;
const lifetimeDelta = {
  blocked: 0,
  byCategory: {} as Record<string, number>,
  byOrganization: {} as Record<string, number>,
};

function scheduleLifetimeFlush(): void {
  lifetimeDirty = true;
  lifetimeTimer ??= setInterval(async () => {
    if (!lifetimeDirty) return;
    lifetimeDirty = false;
    const stats = await loadLifetimeStats();
    stats.blocked += lifetimeDelta.blocked;
    lifetimeDelta.blocked = 0;
    for (const [k, v] of Object.entries(lifetimeDelta.byCategory)) {
      stats.byCategory[k] = (stats.byCategory[k] ?? 0) + v;
    }
    lifetimeDelta.byCategory = {};
    for (const [k, v] of Object.entries(lifetimeDelta.byOrganization)) {
      stats.byOrganization[k] = (stats.byOrganization[k] ?? 0) + v;
    }
    lifetimeDelta.byOrganization = {};
    // Cap the org table so it cannot grow unbounded.
    const orgs = Object.entries(stats.byOrganization);
    if (orgs.length > 300) {
      orgs.sort((a, b) => b[1] - a[1]);
      stats.byOrganization = Object.fromEntries(orgs.slice(0, 200));
    }
    await saveLifetimeStats(stats);
  }, 5000);
}

async function onRuleMatched(
  info: chrome.declarativeNetRequest.MatchedRuleInfoDebug,
): Promise<void> {
  const { request, rule } = info;
  const tabId = request.tabId;
  if (tabId < 0) return;
  // Only count blocking matches. onRuleMatchedDebug does not expose the action:
  // dynamic rules are all allow-rules in our scheme, and the compiler records
  // which static rule ids are not `block` (exceptions, removeparam, headers).
  if (rule.rulesetId === '_dynamic' || rule.rulesetId === '_session') return;
  if ((await nonBlockingRules()).get(rule.rulesetId)?.has(rule.ruleId)) return;

  const settings = await loadSettings();
  if (!settings.statsEnabled) return;

  await restore();
  let counters = tabs.get(tabId);
  if (!counters) {
    counters = { hostname: null, blocked: 0, domains: {} };
    tabs.set(tabId, counters);
  }
  counters.blocked += 1;

  const parsed = parseDomain(request.url);
  const domain = parsed.domain ?? parsed.hostname ?? 'unknown';
  let entry = counters.domains[domain];
  if (!entry) {
    const attribution = await attributeDomain(domain);
    entry = { count: 0, category: attribution.category, organization: attribution.organization };
    counters.domains[domain] = entry;
  }
  entry.count += 1;

  lifetimeDelta.blocked += 1;
  lifetimeDelta.byCategory[entry.category] = (lifetimeDelta.byCategory[entry.category] ?? 0) + 1;
  if (entry.organization) {
    lifetimeDelta.byOrganization[entry.organization] =
      (lifetimeDelta.byOrganization[entry.organization] ?? 0) + 1;
  }
  scheduleLifetimeFlush();
  schedulePersist();
  void updateBadge(tabId);
}

export function resetTab(tabId: number, hostname: string | null): void {
  tabs.set(tabId, { hostname, blocked: 0, domains: {} });
  schedulePersist();
  void updateBadge(tabId);
}

export function dropTab(tabId: number): void {
  tabs.delete(tabId);
  schedulePersist();
}

export async function getTabStats(
  tabId: number,
): Promise<Pick<TabState, 'blocked' | 'byCategory'>> {
  await restore();
  const counters = tabs.get(tabId);
  if (!counters) return { blocked: 0, byCategory: [] };

  const byCategory = new Map<string, CategoryStats>();
  for (const [domain, entry] of Object.entries(counters.domains)) {
    let cat = byCategory.get(entry.category);
    if (!cat) {
      cat = { category: entry.category, count: 0, trackers: [] };
      byCategory.set(entry.category, cat);
    }
    cat.count += entry.count;
    const row: TrackerRow = { domain, organization: entry.organization, count: entry.count };
    cat.trackers.push(row);
  }
  const list = [...byCategory.values()];
  list.sort((a, b) => b.count - a.count);
  for (const cat of list) cat.trackers.sort((a, b) => b.count - a.count);

  return { blocked: counters.blocked, byCategory: list };
}

/** Registers stats listeners. Must be called at SW top level. */
export function initStats(): boolean {
  const api = chrome.declarativeNetRequest;
  if (!('onRuleMatchedDebug' in api) || api.onRuleMatchedDebug === undefined) {
    console.warn('[avalanche] onRuleMatchedDebug unavailable — stats disabled (packed build?)');
    return false;
  }
  api.onRuleMatchedDebug.addListener((info) => {
    void onRuleMatched(info);
  });
  return true;
}
