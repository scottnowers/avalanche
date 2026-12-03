/**
 * Copies the WhoTracks.me tracker database engine from the pinned
 * @ghostery/trackerdb package into the extension assets.
 */
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

import { ASSETS_DIR } from './paths.ts';
import { sha256 } from './fetch.ts';

const require = createRequire(import.meta.url);

export async function copyTrackerDb(): Promise<{ file: string; sha256: string; bytes: number }> {
  // Resolve the package's entry, then walk to its dist/trackerdb.engine.
  const entry = require.resolve('@ghostery/trackerdb');
  const engineSrc = path.join(path.dirname(entry), '..', 'trackerdb.engine');
  const dest = path.join(ASSETS_DIR, 'trackerdb.engine');
  await mkdir(ASSETS_DIR, { recursive: true });
  await copyFile(engineSrc, dest);
  const buf = await readFile(dest);
  return { file: 'trackerdb.engine', sha256: sha256(buf), bytes: buf.byteLength };
}
