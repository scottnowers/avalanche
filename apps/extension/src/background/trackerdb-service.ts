/**
 * WhoTracks.me tracker attribution: blocked request domain → tracker pattern,
 * organization, category. The engine ships as assets/trackerdb.engine and is
 * loaded lazily via the @ghostery/trackerdb SDK (which pins its own compatible
 * adblocker version).
 */
import loadTrackerDBEngine from '@ghostery/trackerdb';

interface Attribution {
  pattern: string | null;
  organization: string | null;
  category: string;
}

type TrackerDb = Awaited<ReturnType<typeof loadTrackerDBEngine>>;

let tdbLoading: Promise<TrackerDb | null> | null = null;
const domainCache = new Map<string, Attribution>();

async function loadDb(): Promise<TrackerDb | null> {
  try {
    const res = await fetch(chrome.runtime.getURL('trackerdb.engine'));
    const bytes = new Uint8Array(await res.arrayBuffer());
    return await loadTrackerDBEngine(bytes);
  } catch (err) {
    console.error('[avalanche] failed to load trackerdb', err);
    return null;
  }
}

function ensureDb(): Promise<TrackerDb | null> {
  tdbLoading ??= loadDb();
  return tdbLoading;
}

/** Attributes a (sub)domain to a tracker; falls back walking up the domain. */
export async function attributeDomain(domain: string): Promise<Attribution> {
  const cached = domainCache.get(domain);
  if (cached) return cached;

  const fallback: Attribution = { pattern: null, organization: null, category: 'other' };
  const db = await ensureDb();
  if (!db) return fallback;

  let candidate = domain;
  let result: Attribution = fallback;
  for (;;) {
    const matches = db.matchDomain(candidate);
    const hit = matches[0];
    if (hit) {
      result = {
        pattern: hit.pattern?.name ?? null,
        organization: hit.organization?.name ?? null,
        category: hit.category?.key ?? 'other',
      };
      break;
    }
    const dot = candidate.indexOf('.');
    if (dot === -1) break;
    candidate = candidate.slice(dot + 1);
  }

  if (domainCache.size > 5000) domainCache.clear();
  domainCache.set(domain, result);
  return result;
}
