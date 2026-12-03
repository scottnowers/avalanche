import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, DEFAULT_SITE_POLICIES } from '../../common/settings';
import { bypassHosts, policyHostname, resolveEffectivePolicy } from '../site-policy';

const settings = { ...DEFAULT_SETTINGS };
const empty = { ...DEFAULT_SITE_POLICIES };

describe('policyHostname', () => {
  it('normalizes URLs and hostnames', () => {
    expect(policyHostname('https://www.Example.com/path?q=1')).toBe('example.com');
    expect(policyHostname('news.example.com')).toBe('news.example.com');
    expect(policyHostname('not a url at all')).toBe('not a url at all');
    expect(policyHostname('https://')).toBe(null);
  });
});

describe('resolveEffectivePolicy', () => {
  it('falls back to the global default', () => {
    const p = resolveEffectivePolicy(settings, empty, 'https://example.com');
    expect(p).toEqual({
      level: 'snowfall',
      siteOverride: false,
      trusted: false,
      restricted: false,
    });
  });

  it('returns dormant everywhere when globally disabled', () => {
    const p = resolveEffectivePolicy({ ...settings, enabled: false }, empty, 'https://example.com');
    expect(p.level).toBe('dormant');
  });

  it('trusted site resolves to dormant', () => {
    const policies = {
      ...empty,
      trusted: { 'example.com': { addedAt: 0, ruleId: 1000 } },
    };
    const p = resolveEffectivePolicy(settings, policies, 'https://example.com');
    expect(p.level).toBe('dormant');
    expect(p.trusted).toBe(true);
  });

  it('trust extends to subdomains', () => {
    const policies = {
      ...empty,
      trusted: { 'example.com': { addedAt: 0, ruleId: 1000 } },
    };
    const p = resolveEffectivePolicy(settings, policies, 'https://cdn.news.example.com');
    expect(p.level).toBe('dormant');
  });

  it('restricted site resolves to whiteout', () => {
    const policies = { ...empty, restricted: { 'example.com': { addedAt: 0 } } };
    const p = resolveEffectivePolicy(settings, policies, 'https://example.com');
    expect(p.level).toBe('whiteout');
    expect(p.restricted).toBe(true);
  });

  it('per-site override beats restriction and trust', () => {
    const policies = {
      trusted: { 'example.com': { addedAt: 0, ruleId: 1000 } },
      restricted: { 'example.com': { addedAt: 0 } },
      siteLevels: { 'example.com': 'flurry' as const },
    };
    const p = resolveEffectivePolicy(settings, policies, 'https://example.com');
    expect(p.level).toBe('flurry');
    expect(p.siteOverride).toBe(true);
  });

  it('global off wins over everything', () => {
    const policies = { ...empty, siteLevels: { 'example.com': 'whiteout' as const } };
    const p = resolveEffectivePolicy(
      { ...settings, enabled: false },
      policies,
      'https://example.com',
    );
    expect(p.level).toBe('dormant');
  });
});

describe('bypassHosts', () => {
  it('is empty without policies', () => {
    expect(bypassHosts(empty)).toEqual([]);
  });

  it('covers trusted sites and sites set to dormant', () => {
    const policies = {
      trusted: { 'trusted.com': { addedAt: 0 } },
      restricted: { 'restricted.com': { addedAt: 0 } },
      siteLevels: { 'quiet.com': 'dormant' as const, 'loud.com': 'whiteout' as const },
    };
    expect(bypassHosts(policies)).toEqual(['quiet.com', 'trusted.com']);
  });

  it('leaves out a trusted site overridden to an active level', () => {
    const policies = {
      trusted: { 'a.com': { addedAt: 0 }, 'b.com': { addedAt: 0 } },
      restricted: {},
      siteLevels: { 'a.com': 'flurry' as const, 'b.com': 'dormant' as const },
    };
    expect(bypassHosts(policies)).toEqual(['b.com']);
  });
});
