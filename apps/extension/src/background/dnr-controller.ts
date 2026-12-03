/**
 * declarativeNetRequest control: category ruleset enable/disable, the global
 * kill-switch, and per-site allowAllRequests bypass rules (trusted sites and
 * sites set to DORMANT).
 */
import {
  ALLOW_ALL_PRIORITY,
  DYNAMIC_RULE_IDS,
  type CategoryId,
  type Level,
} from '../common/constants';
import { loadSettings, loadSitePolicies, saveSitePolicies } from '../common/settings';
import { bypassHosts } from './site-policy';

function allowAllRule(id: number, requestDomains?: string[]): chrome.declarativeNetRequest.Rule {
  return {
    id,
    priority: ALLOW_ALL_PRIORITY,
    action: { type: 'allowAllRequests' },
    condition: {
      resourceTypes: ['main_frame', 'sub_frame'],
      ...(requestDomains ? { requestDomains } : {}),
    },
  };
}

let syncing: Promise<void> = Promise.resolve();

/** Reconciles enabled static rulesets + the global kill switch with settings. Serialized. */
export function syncGlobalState(): Promise<void> {
  syncing = syncing.catch(() => {}).then(syncNow);
  return syncing;
}

async function syncNow(): Promise<void> {
  const settings = await loadSettings();
  const enabledIds = Object.entries(settings.categories)
    .filter(([, on]) => on)
    .map(([id]) => id);
  const current = await chrome.declarativeNetRequest.getEnabledRulesets();

  const enableRulesetIds = settings.enabled ? enabledIds.filter((id) => !current.includes(id)) : [];
  const disableRulesetIds = settings.enabled
    ? current.filter((id) => !enabledIds.includes(id))
    : [...current];

  if (enableRulesetIds.length > 0 || disableRulesetIds.length > 0) {
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds,
      disableRulesetIds,
    });
  }

  // Belt and braces: a global allowAllRequests rule while disabled.
  const dynamic = await chrome.declarativeNetRequest.getDynamicRules();
  const hasGlobalOff = dynamic.some((r) => r.id === DYNAMIC_RULE_IDS.GLOBAL_OFF);
  if (!settings.enabled && !hasGlobalOff) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: [allowAllRule(DYNAMIC_RULE_IDS.GLOBAL_OFF)],
    });
  } else if (settings.enabled && hasGlobalOff) {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [DYNAMIC_RULE_IDS.GLOBAL_OFF],
    });
  }
}

export async function setCategoryEnabled(category: CategoryId, enabled: boolean): Promise<void> {
  const settings = await loadSettings();
  settings.categories[category] = enabled;
  await chrome.storage.local.set({ settings });
  await syncGlobalState();
}

/** Records the trust policy and applies the matching bypass rule. */
export async function setSiteTrusted(hostname: string, trusted: boolean): Promise<void> {
  const policies = await loadSitePolicies();
  if (trusted) {
    policies.trusted[hostname] ??= { addedAt: Date.now() };
    // Restrict and trust are mutually exclusive.
    delete policies.restricted[hostname];
  } else {
    delete policies.trusted[hostname];
  }
  await saveSitePolicies(policies);
  await reconcileDynamicRules();
}

export async function setSiteRestricted(hostname: string, restricted: boolean): Promise<void> {
  const policies = await loadSitePolicies();
  if (restricted) {
    policies.restricted[hostname] = { addedAt: Date.now() };
    // Restrict and trust are mutually exclusive.
    delete policies.trusted[hostname];
  } else {
    delete policies.restricted[hostname];
  }
  await saveSitePolicies(policies);
  await reconcileDynamicRules();
}

/** Sets or clears (null) the per-site level override. */
export async function setSiteLevel(hostname: string, level: Level | null): Promise<void> {
  const policies = await loadSitePolicies();
  if (level === null) delete policies.siteLevels[hostname];
  else policies.siteLevels[hostname] = level;
  await saveSitePolicies(policies);
  await reconcileDynamicRules();
}

function sameHosts(rule: chrome.declarativeNetRequest.Rule, hostname: string): boolean {
  const domains = rule.condition.requestDomains;
  return domains?.length === 1 && domains[0] === hostname;
}

let reconciling: Promise<void> = Promise.resolve();

/**
 * Makes the per-site bypass rules match stored policies. The stored policies
 * are the source of truth, so this is safe to call after any change to them
 * (popup action, settings import, reinstall). Calls are serialized.
 */
export function reconcileDynamicRules(): Promise<void> {
  reconciling = reconciling.catch(() => {}).then(reconcileNow);
  return reconciling;
}

async function reconcileNow(): Promise<void> {
  const wanted = bypassHosts(await loadSitePolicies()).slice(
    0,
    DYNAMIC_RULE_IDS.SITE_BYPASS_MAX - DYNAMIC_RULE_IDS.SITE_BYPASS_MIN + 1,
  );
  const current = (await chrome.declarativeNetRequest.getDynamicRules()).filter(
    (r) => r.id >= DYNAMIC_RULE_IDS.SITE_BYPASS_MIN && r.id <= DYNAMIC_RULE_IDS.SITE_BYPASS_MAX,
  );

  const keep = new Set<string>();
  const removeRuleIds: number[] = [];
  for (const rule of current) {
    const hostname = wanted.find((h) => !keep.has(h) && sameHosts(rule, h));
    if (hostname === undefined) removeRuleIds.push(rule.id);
    else keep.add(hostname);
  }

  const usedIds = new Set(current.map((r) => r.id).filter((id) => !removeRuleIds.includes(id)));
  let nextId: number = DYNAMIC_RULE_IDS.SITE_BYPASS_MIN;
  const addRules: chrome.declarativeNetRequest.Rule[] = [];
  for (const hostname of wanted) {
    if (keep.has(hostname)) continue;
    while (usedIds.has(nextId)) nextId += 1;
    usedIds.add(nextId);
    // requestDomains matches subdomains too, like the policy lookup does.
    addRules.push(allowAllRule(nextId, [hostname]));
  }

  if (removeRuleIds.length > 0 || addRules.length > 0) {
    await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
  }
}
