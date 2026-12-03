import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS } from '../settings';
import { isPlainHostname, isPlainSelector, sanitizeImport } from '../validate';

describe('isPlainSelector', () => {
  it('accepts element-hiding selectors', () => {
    expect(isPlainSelector('div.ad-banner')).toBe(true);
    expect(isPlainSelector('#sidebar > div:nth-of-type(2)')).toBe(true);
  });

  it('rejects scriptlet, HTML-filter and multi-line payloads', () => {
    expect(isPlainSelector('+js(trusted-set-cookie, a, b)')).toBe(false);
    expect(isPlainSelector(' +js(set, a, b)')).toBe(false);
    expect(isPlainSelector('^script:has-text(x)')).toBe(false);
    expect(isPlainSelector('.ad\nevil.com##+js(set, a, b)')).toBe(false);
    expect(isPlainSelector('')).toBe(false);
    expect(isPlainSelector(42)).toBe(false);
  });
});

describe('isPlainHostname', () => {
  it('accepts hostnames only', () => {
    expect(isPlainHostname('news.example.com')).toBe(true);
    expect(isPlainHostname('example.com##+js(x)')).toBe(false);
    expect(isPlainHostname('a,b.com')).toBe(false);
  });
});

describe('sanitizeImport', () => {
  it('rejects files that are not a settings export', () => {
    expect(sanitizeImport(null)).toBe(null);
    expect(sanitizeImport({ policies: {} })).toBe(null);
    expect(sanitizeImport([])).toBe(null);
  });

  it('keeps known fields and falls back to defaults', () => {
    const result = sanitizeImport({
      settings: { enabled: false, globalLevel: 'whiteout', theme: 'glados', surprise: true },
    })!;
    expect(result.settings).toEqual({
      ...DEFAULT_SETTINGS,
      enabled: false,
      globalLevel: 'whiteout',
      theme: 'glados',
    });
    expect(result.sitePolicies).toEqual({ trusted: {}, restricted: {}, siteLevels: {} });
    expect(result.customCosmetics).toEqual({});
  });

  it('restores site policies, dropping legacy rule ids and bad entries', () => {
    const result = sanitizeImport({
      settings: {},
      policies: {
        trusted: { 'example.com': { addedAt: 5, ruleId: 1000 }, 'bad host': { addedAt: 1 } },
        restricted: { 'ads.example': { addedAt: 7 } },
        siteLevels: { 'a.com': 'dormant', 'b.com': 'nonsense' },
      },
    })!;
    expect(result.sitePolicies).toEqual({
      trusted: { 'example.com': { addedAt: 5 } },
      restricted: { 'ads.example': { addedAt: 7 } },
      siteLevels: { 'a.com': 'dormant' },
    });
  });

  it('drops custom rules that are not plain selectors', () => {
    const result = sanitizeImport({
      settings: {},
      custom: {
        'example.com': [
          { selector: '.ad', createdAt: 1 },
          { selector: '+js(trusted-set-cookie, a, b)', createdAt: 2 },
        ],
        'evil.com': [{ selector: '+js(set, a, b)', createdAt: 3 }],
      },
    })!;
    expect(result.customCosmetics).toEqual({ 'example.com': [{ selector: '.ad', createdAt: 1 }] });
  });
});
