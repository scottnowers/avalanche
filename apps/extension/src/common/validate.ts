/**
 * Validation for data that crosses a trust boundary: messages from content
 * scripts and imported settings files.
 */
import { CATEGORY_IDS, LEVELS, type CategoryId, type Level } from './constants';
import {
  DEFAULT_SETTINGS,
  type CustomCosmetics,
  type Settings,
  type SitePolicies,
} from './settings';

export function isPlainHostname(hostname: unknown): hostname is string {
  return typeof hostname === 'string' && hostname.length <= 253 && /^[a-z0-9.-]+$/i.test(hostname);
}

/**
 * Picker rules are element-hiding selectors only. A leading `+` or `^` would
 * make the filter parse as a scriptlet injection or an HTML filter.
 */
export function isPlainSelector(selector: unknown): selector is string {
  return (
    typeof selector === 'string' &&
    selector.length > 0 &&
    selector.length <= 2000 &&
    !/^\s*[+^]|[\n\r]/.test(selector)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function timestamp(value: unknown): number {
  return isRecord(value) && typeof value.addedAt === 'number' ? value.addedAt : Date.now();
}

export interface ImportedState {
  settings: Settings;
  sitePolicies: SitePolicies;
  customCosmetics: CustomCosmetics;
}

/** Rebuilds an exported settings file from known fields only. Null if it is not one. */
export function sanitizeImport(data: unknown): ImportedState | null {
  if (!isRecord(data) || !isRecord(data.settings)) return null;
  const raw = data.settings;

  const categories = { ...DEFAULT_SETTINGS.categories };
  if (isRecord(raw.categories)) {
    for (const id of CATEGORY_IDS) {
      const value = raw.categories[id];
      if (typeof value === 'boolean') categories[id as CategoryId] = value;
    }
  }
  const bool = (value: unknown, fallback: boolean): boolean =>
    typeof value === 'boolean' ? value : fallback;
  const isLevel = (value: unknown): value is Level => LEVELS.includes(value as Level);

  const settings: Settings = {
    enabled: bool(raw.enabled, DEFAULT_SETTINGS.enabled),
    globalLevel: isLevel(raw.globalLevel) ? raw.globalLevel : DEFAULT_SETTINGS.globalLevel,
    categories,
    theme: raw.theme === 'glados' ? 'glados' : 'standard',
    badgeEnabled: bool(raw.badgeEnabled, DEFAULT_SETTINGS.badgeEnabled),
    statsEnabled: bool(raw.statsEnabled, DEFAULT_SETTINGS.statsEnabled),
  };

  const sitePolicies: SitePolicies = { trusted: {}, restricted: {}, siteLevels: {} };
  const policies = isRecord(data.policies) ? data.policies : {};
  for (const key of ['trusted', 'restricted'] as const) {
    const entries = isRecord(policies[key]) ? policies[key] : {};
    for (const [hostname, entry] of Object.entries(entries)) {
      if (isPlainHostname(hostname)) sitePolicies[key][hostname] = { addedAt: timestamp(entry) };
    }
  }
  const levels = isRecord(policies.siteLevels) ? policies.siteLevels : {};
  for (const [hostname, level] of Object.entries(levels)) {
    if (isPlainHostname(hostname) && isLevel(level)) sitePolicies.siteLevels[hostname] = level;
  }

  const customCosmetics: CustomCosmetics = {};
  const custom = isRecord(data.custom) ? data.custom : {};
  for (const [hostname, rules] of Object.entries(custom)) {
    if (!isPlainHostname(hostname) || !Array.isArray(rules)) continue;
    const kept = rules
      .filter((rule): rule is { selector: string; createdAt?: unknown } =>
        isRecord(rule) ? isPlainSelector(rule.selector) : false,
      )
      .map((rule) => ({
        selector: rule.selector,
        createdAt: typeof rule.createdAt === 'number' ? rule.createdAt : Date.now(),
      }));
    if (kept.length > 0) customCosmetics[hostname] = kept;
  }

  return { settings, sitePolicies, customCosmetics };
}
