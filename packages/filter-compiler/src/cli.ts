/**
 * Avalanche filter compiler.
 *
 * Subcommands:
 *   fetch            download all lists into .cache/lists (add --offline to only verify cache)
 *   compile          compile from the existing .cache/lists (no network): DNR rulesets +
 *                    cosmetic engines + trackerdb + manifest + lock
 *   all              fetch then compile
 *
 * Everything under apps/extension/assets/ is produced here and only here.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { buildCosmeticEngine } from './build-cosmetic-engine.ts';
import { convertList, type RulesetReport } from './convert-dnr.ts';
import { fetchAll, sha256, type FetchedList } from './fetch.ts';
import { generateManifest } from './gen-manifest.ts';
import { ASSETS_DIR, ENGINES_DIR, LOCK_FILE, MANIFEST_OUT, RULESETS_DIR } from './paths.ts';
import { CATEGORIES, sourcesForCategory } from './sources.ts';
import { copyTrackerDb } from './trackerdb.ts';
import { stripTrustedScriptlets } from './trust.ts';

interface LockFile {
  fetchedAt: string;
  sources: Record<
    string,
    {
      title: string;
      url: string;
      homepage: string;
      license: string;
      /** May use trust-requiring scriptlets (see trust.ts). */
      trusted: boolean;
      sha256: string;
      bytes: number;
      category: string;
    }
  >;
  rulesets: Record<string, RulesetReport>;
  engines: Record<string, { cosmeticFilters: number; bytes: number }>;
  /** sha256 of every generated file, keyed by path relative to assets/. */
  artifacts: Record<string, string>;
}

/** Relative to assets/. Read by the extension's stats counter. */
const NON_BLOCKING_FILE = 'non-blocking-rules.json';

function log(msg: string): void {
  process.stdout.write(`==> ${msg}\n`);
}

async function compile(lists: Map<string, FetchedList>): Promise<void> {
  await mkdir(RULESETS_DIR, { recursive: true });
  await mkdir(ENGINES_DIR, { recursive: true });

  const lock: LockFile = {
    fetchedAt: new Date().toISOString(),
    sources: {},
    rulesets: {},
    engines: {},
    artifacts: {},
  };

  for (const list of lists.values()) {
    lock.sources[list.source.id] = {
      title: list.source.title,
      url: list.source.url,
      homepage: list.source.homepage,
      license: list.source.license,
      trusted: list.source.trusted === true,
      sha256: list.sha256,
      bytes: list.bytes,
      category: list.source.category,
    };
  }

  // Rule ids per ruleset whose action is not `block` (allow, allowAllRequests,
  // redirect, modifyHeaders). The stats counter skips these: onRuleMatchedDebug
  // reports every match but not its action.
  const nonBlocking: Record<string, number[]> = {};

  for (const category of CATEGORIES) {
    const sources = sourcesForCategory(category.id);
    const rawText = sources.map((s) => lists.get(s.id)?.content ?? '').join('\n');

    log(`converting ${category.id} (${sources.length} lists, ${rawText.length} chars)`);
    const converted = await convertList(category, rawText);
    const rulesetFile = `rulesets/${category.id}.json`;
    const rulesetJson = JSON.stringify(converted.rules);
    await writeFile(path.join(ASSETS_DIR, rulesetFile), rulesetJson, 'utf8');
    lock.rulesets[category.id] = converted.report;
    nonBlocking[category.id] = (converted.rules as { id: number; action: { type: string } }[])
      .filter((rule) => rule.action.type !== 'block')
      .map((rule) => rule.id);
    lock.artifacts[rulesetFile] = sha256(rulesetJson);
    log(
      `  ${category.id}: ${converted.report.rules} rules ` +
        `(${converted.report.regexRules} regex, ${converted.report.errors} unconvertible, ` +
        `${converted.report.limited} limit hits)`,
    );

    if (category.cosmetics) {
      // Untrusted lists lose their trust-requiring scriptlet filters first.
      let stripped = 0;
      const cosmeticText = sources
        .map((s) => {
          const content = lists.get(s.id)?.content ?? '';
          if (s.trusted) return content;
          const result = stripTrustedScriptlets(content);
          stripped += result.removed;
          return result.text;
        })
        .join('\n');
      if (stripped > 0) log(`  ${category.id}: dropped ${stripped} untrusted scriptlet filters`);
      const engine = buildCosmeticEngine(category.id, cosmeticText);
      const engineFile = `engines/${category.id}.engine`;
      await writeFile(path.join(ASSETS_DIR, engineFile), engine.bytes);
      lock.engines[category.id] = engine.report;
      lock.artifacts[engineFile] = sha256(Buffer.from(engine.bytes));
      log(
        `  ${category.id}: cosmetic engine ${engine.report.cosmeticFilters} filters, ` +
          `${(engine.report.bytes / 1024).toFixed(0)} KB`,
      );
    }
  }

  const nonBlockingJson = JSON.stringify(nonBlocking);
  await writeFile(path.join(ASSETS_DIR, NON_BLOCKING_FILE), nonBlockingJson, 'utf8');
  lock.artifacts[NON_BLOCKING_FILE] = sha256(nonBlockingJson);

  log('copying trackerdb.engine');
  const tdb = await copyTrackerDb();
  lock.artifacts[tdb.file] = tdb.sha256;

  log('generating manifest');
  await generateManifest();
  lock.artifacts['manifest.json'] = sha256(await readFile(MANIFEST_OUT));

  await writeFile(LOCK_FILE, `${JSON.stringify(lock, null, 2)}\n`, 'utf8');
  log(`wrote ${path.relative(process.cwd(), LOCK_FILE)}`);

  const totalRegex = Object.values(lock.rulesets).reduce((n, r) => n + r.regexRules, 0);
  log(`total regex rules across all rulesets: ${totalRegex} (Chrome cap ~1000 enabled)`);
}

async function main(): Promise<void> {
  const [cmd = 'all', ...flags] = process.argv.slice(2);
  const offline = flags.includes('--offline');

  switch (cmd) {
    case 'fetch': {
      const lists = await fetchAll(offline);
      log(`fetched ${lists.size} lists into .cache/lists`);
      break;
    }
    case 'compile': {
      const lists = await fetchAll(true);
      await compile(lists);
      break;
    }
    case 'all': {
      const lists = await fetchAll(offline);
      await compile(lists);
      break;
    }
    default:
      throw new Error(`unknown subcommand: ${cmd} (expected fetch | compile | all)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
