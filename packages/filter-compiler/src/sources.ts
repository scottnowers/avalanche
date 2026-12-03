/**
 * Registry of filter-list sources. This is the single source of truth for which
 * lists exist, which category (= DNR ruleset + cosmetic engine) they feed, and
 * where they are fetched from.
 */

export type CategoryId = 'ads' | 'privacy' | 'annoyances' | 'malware' | `regional-${string}`;

export interface ListSource {
  /** Stable identifier; also the cache filename. */
  id: string;
  title: string;
  category: CategoryId;
  url: string;
  homepage: string;
  /** Upstream license, as stated by the list (see THIRD_PARTY_NOTICES.md). */
  license: string;
  /**
   * Whether the list may use scriptlets marked `requiresTrust` (uBO's
   * `trusted-*` family, which can rewrite responses, set cookies, click
   * elements). Only uBlock Origin's own lists, matching uBO's policy.
   */
  trusted?: boolean;
}

export interface CategorySpec {
  id: CategoryId;
  title: string;
  /** Enabled in the manifest by default. */
  enabledByDefault: boolean;
  /** Whether a cosmetic engine is built for this category. */
  cosmetics: boolean;
  /** Per-ruleset budget for regex rules (Chrome caps ~1000 per extension). */
  maxRegexRules: number;
  /** Per-ruleset budget for total DNR rules. */
  maxRules: number;
}

export const CATEGORIES: CategorySpec[] = [
  {
    id: 'ads',
    title: 'Ads',
    enabledByDefault: true,
    cosmetics: true,
    maxRegexRules: 400,
    maxRules: 80_000,
  },
  {
    id: 'privacy',
    title: 'Privacy',
    enabledByDefault: true,
    cosmetics: true,
    maxRegexRules: 250,
    maxRules: 100_000,
  },
  {
    id: 'annoyances',
    title: 'Annoyances',
    enabledByDefault: true,
    cosmetics: true,
    maxRegexRules: 150,
    maxRules: 30_000,
  },
  {
    id: 'malware',
    title: 'Malware protection',
    enabledByDefault: true,
    cosmetics: false,
    maxRegexRules: 100,
    maxRules: 30_000,
  },
  {
    id: 'regional-de',
    title: 'Regional — Germany',
    enabledByDefault: false,
    cosmetics: true,
    maxRegexRules: 20,
    maxRules: 30_000,
  },
  {
    id: 'regional-fr',
    title: 'Regional — France',
    enabledByDefault: false,
    cosmetics: true,
    maxRegexRules: 20,
    maxRules: 30_000,
  },
  {
    id: 'regional-es',
    title: 'Regional — Spain',
    enabledByDefault: false,
    cosmetics: true,
    maxRegexRules: 20,
    maxRules: 30_000,
  },
  {
    id: 'regional-it',
    title: 'Regional — Italy',
    enabledByDefault: false,
    cosmetics: true,
    maxRegexRules: 20,
    maxRules: 30_000,
  },
  {
    id: 'regional-nl',
    title: 'Regional — Netherlands',
    enabledByDefault: false,
    cosmetics: true,
    maxRegexRules: 20,
    maxRules: 30_000,
  },
  {
    id: 'regional-jp',
    title: 'Regional — Japan',
    enabledByDefault: false,
    cosmetics: true,
    maxRegexRules: 20,
    maxRules: 30_000,
  },
];

const EASYLIST_LICENSE = 'GPL-3.0 or CC BY-SA 3.0';
const UASSETS_HOME = 'https://github.com/uBlockOrigin/uAssets';

export const SOURCES: ListSource[] = [
  // --- ads ---
  {
    id: 'easylist',
    title: 'EasyList',
    category: 'ads',
    url: 'https://easylist.to/easylist/easylist.txt',
    homepage: 'https://easylist.to',
    license: EASYLIST_LICENSE,
  },
  // uAssets sources use the pre-aggregated .min.txt builds (what uBO itself
  // subscribes to): the raw filters/*.txt files are stubs whose content lives
  // behind !#include directives our fetcher does not resolve.
  {
    id: 'ublock-filters',
    title: 'uBlock filters',
    category: 'ads',
    url: 'https://ublockorigin.github.io/uAssetsCDN/filters/filters.min.txt',
    homepage: UASSETS_HOME,
    license: 'GPL-3.0',
    trusted: true,
  },
  {
    id: 'ublock-quick-fixes',
    title: 'uBlock filters — quick fixes',
    category: 'ads',
    url: 'https://ublockorigin.github.io/uAssetsCDN/filters/quick-fixes.min.txt',
    homepage: UASSETS_HOME,
    license: 'GPL-3.0',
    trusted: true,
  },
  {
    id: 'ublock-unbreak',
    title: 'uBlock filters — unbreak',
    category: 'ads',
    url: 'https://ublockorigin.github.io/uAssetsCDN/filters/unbreak.min.txt',
    homepage: UASSETS_HOME,
    license: 'GPL-3.0',
    trusted: true,
  },
  // --- privacy ---
  {
    id: 'easyprivacy',
    title: 'EasyPrivacy',
    category: 'privacy',
    url: 'https://easylist.to/easylist/easyprivacy.txt',
    homepage: 'https://easylist.to',
    license: EASYLIST_LICENSE,
  },
  {
    id: 'ublock-privacy',
    title: 'uBlock filters — privacy',
    category: 'privacy',
    url: 'https://ublockorigin.github.io/uAssetsCDN/filters/privacy.min.txt',
    homepage: UASSETS_HOME,
    license: 'GPL-3.0',
    trusted: true,
  },
  {
    id: 'peter-lowe',
    title: "Peter Lowe's Ad and tracking server list",
    category: 'privacy',
    url: 'https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=0&mimetype=plaintext',
    homepage: 'https://pgl.yoyo.org/adservers/',
    license: 'McRae GPL (non-commercial)',
  },
  // --- annoyances ---
  {
    id: 'fanboy-annoyance',
    title: "Fanboy's Annoyance List (incl. Social + Cookie)",
    category: 'annoyances',
    url: 'https://secure.fanboy.co.nz/fanboy-annoyance.txt',
    homepage: 'https://easylist.to',
    license: 'CC BY 3.0',
  },
  {
    id: 'ublock-annoyances',
    title: 'uBlock filters — annoyances',
    category: 'annoyances',
    url: 'https://ublockorigin.github.io/uAssetsCDN/filters/annoyances.min.txt',
    homepage: UASSETS_HOME,
    license: 'GPL-3.0',
    trusted: true,
  },
  // --- malware ---
  {
    id: 'urlhaus-online',
    title: 'Online Malicious URL Blocklist (URLhaus)',
    category: 'malware',
    url: 'https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-online.txt',
    homepage: 'https://gitlab.com/malware-filter/urlhaus-filter',
    license: 'CC0-1.0 (data) / MIT',
  },
  {
    id: 'ublock-badware',
    title: 'uBlock filters — badware risks',
    category: 'malware',
    url: 'https://ublockorigin.github.io/uAssetsCDN/filters/badware.min.txt',
    homepage: UASSETS_HOME,
    license: 'GPL-3.0',
    trusted: true,
  },
  // --- regional ---
  {
    id: 'easylist-germany',
    title: 'EasyList Germany',
    category: 'regional-de',
    url: 'https://easylist.to/easylistgermany/easylistgermany.txt',
    homepage: 'https://easylist.to',
    license: EASYLIST_LICENSE,
  },
  {
    id: 'liste-fr',
    title: 'Liste FR',
    category: 'regional-fr',
    url: 'https://easylist-downloads.adblockplus.org/liste_fr.txt',
    homepage: 'https://forums.lanik.us/viewforum.php?f=91',
    license: 'CC BY-SA 3.0',
  },
  {
    id: 'easylist-spanish',
    title: 'EasyList Spanish',
    category: 'regional-es',
    url: 'https://easylist-downloads.adblockplus.org/easylistspanish.txt',
    homepage: 'https://easylist.to',
    license: EASYLIST_LICENSE,
  },
  {
    id: 'easylist-italy',
    title: 'EasyList Italy',
    category: 'regional-it',
    url: 'https://easylist-downloads.adblockplus.org/easylistitaly.txt',
    homepage: 'https://easylist.to',
    license: EASYLIST_LICENSE,
  },
  {
    id: 'easylist-dutch',
    title: 'EasyList Dutch',
    category: 'regional-nl',
    url: 'https://easylist-downloads.adblockplus.org/easylistdutch.txt',
    homepage: 'https://easylist.to',
    license: EASYLIST_LICENSE,
  },
  {
    id: 'adguard-japanese',
    title: 'AdGuard Japanese filter (uBO build)',
    category: 'regional-jp',
    url: 'https://filters.adtidy.org/extension/ublock/filters/7.txt',
    homepage: 'https://github.com/AdguardTeam/AdguardFilters',
    license: 'GPL-3.0',
  },
];

export function sourcesForCategory(category: CategoryId): ListSource[] {
  return SOURCES.filter((s) => s.category === category);
}
