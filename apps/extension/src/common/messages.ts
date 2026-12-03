import type { CategoryId, Level } from './constants';
import type { CustomCosmetic, Settings } from './settings';

/** Serializable extended (procedural) selector, as produced by the engine. */
export type ExtendedSelector = unknown;

// ---- content script → service worker -------------------------------------

export interface GetCosmeticsMessage {
  type: 'getCosmetics';
  bootstrap?: boolean;
  /** DOM-mutation updates (DOMMonitor "features" payload). */
  classes?: string[];
  ids?: string[];
  hrefs?: string[];
}

export interface PickerSaveMessage {
  type: 'pickerSave';
  hostname: string;
  selector: string;
}

// ---- popup/options → service worker --------------------------------------

export interface GetTabStateMessage {
  type: 'getTabState';
  tabId: number;
}

export interface SetSiteLevelMessage {
  type: 'setSiteLevel';
  hostname: string;
  /** null clears the override back to the global default. */
  level: Level | null;
}

export interface SetSiteTrustMessage {
  type: 'setSiteTrust';
  hostname: string;
  trusted: boolean;
}

export interface SetSiteRestrictMessage {
  type: 'setSiteRestrict';
  hostname: string;
  restricted: boolean;
}

export interface SetGlobalEnabledMessage {
  type: 'setGlobalEnabled';
  enabled: boolean;
}

export interface SetGlobalLevelMessage {
  type: 'setGlobalLevel';
  level: Level;
}

export interface SetCategoryEnabledMessage {
  type: 'setCategoryEnabled';
  category: CategoryId;
  enabled: boolean;
}

export interface RemoveCustomCosmeticMessage {
  type: 'removeCustomCosmetic';
  hostname: string;
  selector: string;
}

export interface StartPickerMessage {
  type: 'startPicker';
  tabId: number;
}

export interface RunUpdateNowMessage {
  type: 'runUpdateNow';
}

export type Message =
  | GetCosmeticsMessage
  | PickerSaveMessage
  | GetTabStateMessage
  | SetSiteLevelMessage
  | SetSiteTrustMessage
  | SetSiteRestrictMessage
  | SetGlobalEnabledMessage
  | SetGlobalLevelMessage
  | SetCategoryEnabledMessage
  | RemoveCustomCosmeticMessage
  | StartPickerMessage
  | RunUpdateNowMessage;

// ---- responses ------------------------------------------------------------

/** false means "cosmetics disabled on this page" — content script stops. */
export type GetCosmeticsResponse = false | { extended: ExtendedSelector[] };

export interface TrackerRow {
  domain: string;
  organization: string | null;
  count: number;
}

export interface CategoryStats {
  category: string;
  count: number;
  trackers: TrackerRow[];
}

export interface TabState {
  hostname: string | null;
  effectiveLevel: Level;
  /** Whether the level comes from a per-site override (vs the global default). */
  siteOverride: boolean;
  trusted: boolean;
  restricted: boolean;
  blocked: number;
  byCategory: CategoryStats[];
  settings: Settings;
}

export interface CustomCosmeticRow extends CustomCosmetic {
  hostname: string;
}

export function sendMessage<R = unknown>(message: Message): Promise<R> {
  return chrome.runtime.sendMessage(message);
}
