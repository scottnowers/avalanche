/**
 * esbuild driver (ADR-0003). Produces the unpacked extension in dist/:
 * six bundles + copied assets (rulesets, engines, trackerdb, manifest,
 * fonts, icons, HTML). `--watch` rebuilds on change.
 */
import * as esbuild from 'esbuild';
import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, 'dist');
const assets = path.join(here, 'assets');
const watch = process.argv.includes('--watch');

const common: esbuild.BuildOptions = {
  bundle: true,
  sourcemap: true,
  minify: false,
  logLevel: 'info',
  target: 'chrome121',
  jsx: 'automatic',
  jsxImportSource: 'preact',
};

const builds: esbuild.BuildOptions[] = [
  {
    ...common,
    entryPoints: [path.join(here, 'src/background/main.ts')],
    outfile: path.join(dist, 'background.js'),
    format: 'esm',
  },
  {
    ...common,
    entryPoints: [
      { in: path.join(here, 'src/content/cosmetics.ts'), out: 'content-cosmetics' },
      { in: path.join(here, 'src/content/picker.ts'), out: 'content-picker' },
      // Classic script loaded before the stylesheet: MV3's CSP forbids inline scripts.
      { in: path.join(here, 'src/ui/theme-preload.ts'), out: 'theme-preload' },
    ],
    outdir: dist,
    format: 'iife',
  },
  {
    ...common,
    entryPoints: [
      { in: path.join(here, 'src/ui/popup/main.tsx'), out: 'popup/main' },
      { in: path.join(here, 'src/ui/options/main.tsx'), out: 'options/main' },
    ],
    outdir: dist,
    format: 'esm',
    loader: { '.woff2': 'file', '.woff': 'empty' },
    assetNames: 'fonts/[name]',
  },
];

async function copyStatic(): Promise<void> {
  // Generated artifacts (manifest, rulesets, engines, trackerdb, lock file).
  for (const entry of await readdir(assets)) {
    await cp(path.join(assets, entry), path.join(dist, entry), { recursive: true });
  }
  // UI HTML.
  await cp(path.join(here, 'src/ui/popup/index.html'), path.join(dist, 'popup/index.html'));
  await cp(path.join(here, 'src/ui/options/index.html'), path.join(dist, 'options/index.html'));
}

async function main(): Promise<void> {
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });
  await copyStatic();

  if (watch) {
    const contexts = await Promise.all(builds.map((b) => esbuild.context(b)));
    await Promise.all(contexts.map((c) => c.watch()));
    console.log('watching… (reload the extension after changes)');
  } else {
    await Promise.all(builds.map((b) => esbuild.build(b)));
    console.log(`built → ${path.relative(process.cwd(), dist)}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
