import { describe, expect, it } from 'vitest';

import { buildCosmeticEngine } from '../build-cosmetic-engine.ts';
import { requiresTrust, stripTrustedScriptlets } from '../trust.ts';

const LIST = [
  'example.com##.ad',
  'example.com##+js(set-constant, adsEnabled, false)',
  'example.com##+js(trusted-set-cookie, consent, yes)',
  'example.com##+js(rpnt, script, foo, bar)',
  'example.com##+js(trusted-made-up-later, x)',
  "example.com#%#//scriptlet('trusted-click-element', '#accept')",
  'example.com#@#+js(trusted-set-cookie, consent, yes)',
  '||tracker.example^',
].join('\n');

describe('requiresTrust', () => {
  it('follows the upstream requiresTrust flag, with or without .js', () => {
    expect(requiresTrust('trusted-set-cookie')).toBe(true);
    expect(requiresTrust('trusted-set-cookie.js')).toBe(true);
    // Flagged upstream without the trusted- prefix.
    expect(requiresTrust('replace-node-text')).toBe(true);
    expect(requiresTrust('rpnt')).toBe(true);
    expect(requiresTrust('set-constant')).toBe(false);
  });

  it('refuses unknown trusted-* names', () => {
    expect(requiresTrust('trusted-made-up-later')).toBe(true);
  });
});

describe('stripTrustedScriptlets', () => {
  it('drops trust-requiring scriptlet filters and nothing else', () => {
    const { text, removed } = stripTrustedScriptlets(LIST);
    expect(removed).toBe(4);
    expect(text.split('\n')).toEqual([
      'example.com##.ad',
      'example.com##+js(set-constant, adsEnabled, false)',
      // Exceptions inject nothing, so they stay.
      'example.com#@#+js(trusted-set-cookie, consent, yes)',
      '||tracker.example^',
    ]);
  });

  it('leaves an engine with no trusted scriptlet filters', () => {
    const before = buildCosmeticEngine('ads', LIST).report.cosmeticFilters;
    const after = buildCosmeticEngine('ads', stripTrustedScriptlets(LIST).text).report
      .cosmeticFilters;
    expect(after).toBeLessThan(before);
  });
});
