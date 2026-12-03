import { CATEGORY_IDS, DEFAULT_LEVEL, type CategoryId, type Level } from './constants';

export interface Settings {
  /** Global power switch. Off = containment field offline everywhere. */
  enabled: boolean;
  globalLevel: Level;
  categories: Record<CategoryId, boolean>;
  theme: 'standard' | 'glados';
  badgeEnabled: boolean;
  statsEnabled: boolean;
}

export interface SitePolicies {
  /** hostname → trusted (no filtering). `ruleId` is a legacy field, ignored. */
  trusted: Record<string, { addedAt: number; ruleId?: number }>;
  /** hostname → forced WHITEOUT. */
  restricted: Record<string, { addedAt: number }>;
  /** hostname → per-site level override. */
  siteLevels: Record<string, Level>;
}

export interface CustomCosmetic {
  selector: string;
  createdAt: number;
}

/** hostname → picker-created cosmetic rules. */
export type CustomCosmetics = Record<string, CustomCosmetic[]>;

export interface LifetimeStats {
  blocked: number;
  byCategory: Record<string, number>;
  /** organization name → blocked count, capped to the top ~200 entries. */
  byOrganization: Record<string, number>;
  since: number;
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  globalLevel: DEFAULT_LEVEL,
  categories: Object.fromEntries(
    CATEGORY_IDS.map((id) => [id, !id.startsWith('regional-')]),
  ) as Record<CategoryId, boolean>,
  theme: 'standard',
  badgeEnabled: true,
  statsEnabled: true,
};

export const DEFAULT_SITE_POLICIES: SitePolicies = {
  trusted: {},
  restricted: {},
  siteLevels: {},
};

export const DEFAULT_LIFETIME_STATS: LifetimeStats = {
  blocked: 0,
  byCategory: {},
  byOrganization: {},
  since: Date.now(),
};

const KEYS = {
  settings: 'settings',
  sitePolicies: 'sitePolicies',
  customCosmetics: 'customCosmetics',
  lifetimeStats: 'lifetimeStats',
} as const;

async function get<T>(key: string, fallback: T): Promise<T> {
  const stored = await chrome.storage.local.get(key);
  const value = stored[key];
  return value === undefined ? fallback : { ...fallback, ...value };
}

export const loadSettings = (): Promise<Settings> => get(KEYS.settings, DEFAULT_SETTINGS);
export const saveSettings = (s: Settings): Promise<void> =>
  chrome.storage.local.set({ [KEYS.settings]: s });

export const loadSitePolicies = (): Promise<SitePolicies> =>
  get(KEYS.sitePolicies, DEFAULT_SITE_POLICIES);
export const saveSitePolicies = (p: SitePolicies): Promise<void> =>
  chrome.storage.local.set({ [KEYS.sitePolicies]: p });

export const loadCustomCosmetics = async (): Promise<CustomCosmetics> => {
  const stored = await chrome.storage.local.get(KEYS.customCosmetics);
  return (stored[KEYS.customCosmetics] as CustomCosmetics | undefined) ?? {};
};
export const saveCustomCosmetics = (c: CustomCosmetics): Promise<void> =>
  chrome.storage.local.set({ [KEYS.customCosmetics]: c });

export const loadLifetimeStats = (): Promise<LifetimeStats> =>
  get(KEYS.lifetimeStats, DEFAULT_LIFETIME_STATS);
export const saveLifetimeStats = (s: LifetimeStats): Promise<void> =>
  chrome.storage.local.set({ [KEYS.lifetimeStats]: s });

export const STORAGE_KEYS = KEYS;
