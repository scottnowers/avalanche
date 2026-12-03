import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { CACHE_DIR } from './paths.ts';
import { SOURCES, type ListSource } from './sources.ts';

export interface FetchedList {
  source: ListSource;
  content: string;
  sha256: string;
  bytes: number;
}

export function sha256(data: string | Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

function cachePath(source: ListSource): string {
  return path.join(CACHE_DIR, `${source.id}.txt`);
}

export async function fetchList(source: ListSource): Promise<FetchedList> {
  const res = await fetch(source.url, {
    headers: {
      'user-agent': 'avalanche-filter-compiler/0.1 (+https://github.com/scottnowers/avalanche)',
    },
  });
  if (!res.ok) {
    throw new Error(
      `fetch failed for ${source.id}: ${res.status} ${res.statusText} (${source.url})`,
    );
  }
  const content = await res.text();
  if (content.length < 100) {
    throw new Error(`suspiciously small response for ${source.id} (${content.length} bytes)`);
  }
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(cachePath(source), content, 'utf8');
  return { source, content, sha256: sha256(content), bytes: Buffer.byteLength(content) };
}

export async function readCachedList(source: ListSource): Promise<FetchedList> {
  const content = await readFile(cachePath(source), 'utf8');
  return { source, content, sha256: sha256(content), bytes: Buffer.byteLength(content) };
}

/** Fetch all lists (or reuse the cache when offline=true). */
export async function fetchAll(offline = false): Promise<Map<string, FetchedList>> {
  const out = new Map<string, FetchedList>();
  const results = await Promise.allSettled(
    SOURCES.map(async (source) => (offline ? readCachedList(source) : fetchList(source))),
  );
  const failures: string[] = [];
  results.forEach((r, i) => {
    const source = SOURCES[i]!;
    if (r.status === 'fulfilled') {
      out.set(source.id, r.value);
    } else {
      failures.push(`${source.id}: ${String(r.reason)}`);
    }
  });
  if (failures.length > 0) {
    throw new Error(`list fetch failures:\n  ${failures.join('\n  ')}`);
  }
  return out;
}
