/**
 * Runtime cosmetic-engine refresh (the "hybrid updates" half that does not
 * need an extension reload). A daily alarm refetches the raw filter lists,
 * re-parses per-category cosmetic engines in the service worker, and stores
 * them in IndexedDB; cosmetic-service prefers a stored engine newer than the
 * packaged build. Static DNR rulesets only ever change via `make update-lists`.
 *
 * This is the extension's only outbound network traffic: plain GETs of the
 * list URLs recorded in the packaged lists.lock.json, for enabled categories.
 */
import { FiltersEngine } from '@ghostery/adblocker';

import { COSMETIC_CATEGORY_IDS } from '../common/constants';
import { loadSettings } from '../common/settings';
import { stripTrustedScriptlets } from '../common/trust';

const ALARM = 'avalanche-engine-update';
const DB_NAME = 'avalanche';
const STORE = 'engines';
/** Largest list is ~2 MB; anything far beyond that is not a filter list. */
const MAX_LIST_BYTES = 16 * 1024 * 1024;

export interface StoredEngine {
  category: string;
  bytes: Uint8Array;
  builtAt: number;
}

const ENGINE_CONFIG = {
  loadNetworkFilters: false,
  loadCosmeticFilters: true,
  loadGenericCosmeticsFilters: true,
  loadExtendedSelectors: true,
  enableMutationObserver: true,
} as const;

// ---- tiny IndexedDB wrapper ----------------------------------------------

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'category' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putEngine(entry: StoredEngine): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getStoredEngine(category: string): Promise<StoredEngine | null> {
  try {
    const db = await openDb();
    const entry = await new Promise<StoredEngine | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).get(category);
      req.onsuccess = () => resolve((req.result as StoredEngine | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return entry;
  } catch {
    return null;
  }
}

// ---- update job -----------------------------------------------------------

interface Lock {
  fetchedAt: string;
  sources: Record<string, { url: string; category: string; trusted?: boolean }>;
}

async function fetchList(url: string): Promise<string> {
  const res = await fetch(url, { cache: 'no-cache', credentials: 'omit' });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  if (Number(res.headers.get('content-length') ?? 0) > MAX_LIST_BYTES) {
    throw new Error(`oversized response for ${url}`);
  }
  const text = await res.text();
  if (text.length > MAX_LIST_BYTES) throw new Error(`oversized response for ${url}`);
  return text;
}

async function loadLock(): Promise<Lock> {
  const res = await fetch(chrome.runtime.getURL('lists.lock.json'));
  return res.json();
}

/** The packaged build time — stored engines older than this are stale. */
export async function packagedBuiltAt(): Promise<number> {
  try {
    return Date.parse((await loadLock()).fetchedAt);
  } catch {
    return 0;
  }
}

export async function updateCosmeticEngines(): Promise<{ updated: string[]; failed: string[] }> {
  const [lock, settings] = await Promise.all([loadLock(), loadSettings()]);
  const updated: string[] = [];
  const failed: string[] = [];

  for (const category of COSMETIC_CATEGORY_IDS) {
    // Disabled categories are never queried, so there is nothing to refresh.
    if (!settings.categories[category]) continue;
    const sources = Object.values(lock.sources).filter((s) => s.category === category);
    if (sources.length === 0) continue;

    try {
      const texts = await Promise.all(
        sources.map(async (source) => {
          const text = await fetchList(source.url);
          // Same trust gate as the build-time compiler.
          return source.trusted === true ? text : stripTrustedScriptlets(text).text;
        }),
      );
      const engine = FiltersEngine.parse(texts.join('\n'), ENGINE_CONFIG);
      await putEngine({ category, bytes: engine.serialize(), builtAt: Date.now() });
      updated.push(category);
    } catch (err) {
      console.warn(`[avalanche] cosmetic update failed for ${category}`, err);
      failed.push(category);
    }
  }

  await chrome.storage.local.set({
    lastCosmeticUpdate: { at: Date.now(), updated, failed },
  });
  return { updated, failed };
}

/** Registers the daily update alarm. Call at SW top level. */
export function initUpdater(onEnginesUpdated: () => void): void {
  chrome.alarms.get(ALARM).then((existing) => {
    if (!existing) {
      void chrome.alarms.create(ALARM, { periodInMinutes: 24 * 60, delayInMinutes: 60 });
    }
  });
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === ALARM) {
      void updateCosmeticEngines().then(onEnginesUpdated);
    }
  });
}
