/** Blocking levels, in ascending order of containment. */
export const LEVELS = ['dormant', 'flurry', 'snowfall', 'whiteout'] as const;
export type Level = (typeof LEVELS)[number];

export const DEFAULT_LEVEL: Level = 'snowfall';

export const LEVEL_LABELS: Record<Level, string> = {
  dormant: 'DORMANT',
  flurry: 'FLURRY',
  snowfall: 'SNOWFALL',
  whiteout: 'WHITEOUT',
};

export const LEVEL_CAPTIONS: Record<Level, string> = {
  dormant: 'Containment offline. Trackers roam free. Presumably you have your reasons.',
  flurry: 'Minimal protocol. Only network-level specimens are contained.',
  snowfall: 'Standard protocol. Recommended for all test environments.',
  whiteout: 'Full containment. Some sites may fail. They were poorly built.',
};

/** Category ruleset ids — must match packages/filter-compiler/src/sources.ts. */
export const CATEGORY_IDS = [
  'ads',
  'privacy',
  'annoyances',
  'malware',
  'regional-de',
  'regional-fr',
  'regional-es',
  'regional-it',
  'regional-nl',
  'regional-jp',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

export const CATEGORY_TITLES: Record<CategoryId, string> = {
  ads: 'ADS',
  privacy: 'PRIVACY',
  annoyances: 'ANNOYANCES',
  malware: 'MALWARE PROTECTION',
  'regional-de': 'REGIONAL — GERMANY',
  'regional-fr': 'REGIONAL — FRANCE',
  'regional-es': 'REGIONAL — SPAIN',
  'regional-it': 'REGIONAL — ITALY',
  'regional-nl': 'REGIONAL — NETHERLANDS',
  'regional-jp': 'REGIONAL — JAPAN',
};

/** Categories that ship a cosmetic engine blob (assets/engines/<id>.engine). */
export const COSMETIC_CATEGORY_IDS: CategoryId[] = [
  'ads',
  'privacy',
  'annoyances',
  'regional-de',
  'regional-fr',
  'regional-es',
  'regional-it',
  'regional-nl',
  'regional-jp',
];

/** Dynamic DNR rule id space (ADR-0005). */
export const DYNAMIC_RULE_IDS = {
  /** Global kill switch allowAllRequests rule. */
  GLOBAL_OFF: 1,
  /** Per-site bypass rules (trusted, or set to DORMANT) live in this range. */
  SITE_BYPASS_MIN: 1_000,
  SITE_BYPASS_MAX: 4_999,
} as const;

/** Priority for allowAllRequests rules — must outrank every block rule. */
export const ALLOW_ALL_PRIORITY = 1_000_000;

/** WhoTracks.me category ids we group by in the popup (everything else → 'other'). */
export const TRACKER_CATEGORY_LABELS: Record<string, string> = {
  advertising: 'ADVERTISING',
  site_analytics: 'ANALYTICS',
  social_media: 'SOCIAL',
  audio_video_player: 'AUDIO / VIDEO',
  cdn: 'CDN',
  comments: 'COMMENTS',
  customer_interaction: 'CUSTOMER INTERACTION',
  essential: 'ESSENTIAL',
  hosting: 'HOSTING',
  misc: 'MISC',
  email: 'EMAIL',
  extensions: 'EXTENSIONS',
  consent: 'CONSENT',
  telemetry: 'TELEMETRY',
  unidentified: 'UNIDENTIFIED',
  other: 'OTHER',
};
