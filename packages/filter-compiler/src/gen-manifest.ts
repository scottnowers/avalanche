/**
 * Generates the extension manifest from the template: injects the version and
 * the declarative_net_request.rule_resources list from the category registry.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { MANIFEST_OUT, MANIFEST_TEMPLATE, REPO_ROOT } from './paths.ts';
import { CATEGORIES } from './sources.ts';

export async function generateManifest(): Promise<void> {
  const template = JSON.parse(await readFile(MANIFEST_TEMPLATE, 'utf8'));
  const pkg = JSON.parse(
    await readFile(path.join(REPO_ROOT, 'apps', 'extension', 'package.json'), 'utf8'),
  );

  template.version = pkg.version;
  template.declarative_net_request.rule_resources = CATEGORIES.map((c) => ({
    id: c.id,
    enabled: c.enabledByDefault,
    path: `rulesets/${c.id}.json`,
  }));

  await writeFile(MANIFEST_OUT, `${JSON.stringify(template, null, 2)}\n`, 'utf8');
}
