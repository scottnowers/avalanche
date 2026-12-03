import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));

export const REPO_ROOT = path.resolve(here, '..', '..', '..');
export const CACHE_DIR = path.join(REPO_ROOT, '.cache', 'lists');
export const ASSETS_DIR = path.join(REPO_ROOT, 'apps', 'extension', 'assets');
export const RULESETS_DIR = path.join(ASSETS_DIR, 'rulesets');
export const ENGINES_DIR = path.join(ASSETS_DIR, 'engines');
export const LOCK_FILE = path.join(ASSETS_DIR, 'lists.lock.json');
export const MANIFEST_TEMPLATE = path.join(
  REPO_ROOT,
  'apps',
  'extension',
  'manifest.template.json',
);
export const MANIFEST_OUT = path.join(ASSETS_DIR, 'manifest.json');
