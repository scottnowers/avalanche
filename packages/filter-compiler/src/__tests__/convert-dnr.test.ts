import { describe, expect, it } from 'vitest';

import { buildCosmeticEngine } from '../build-cosmetic-engine.ts';
import { convertList } from '../convert-dnr.ts';
import type { CategorySpec } from '../sources.ts';

const CATEGORY: CategorySpec = {
  id: 'ads',
  title: 'Ads',
  enabledByDefault: true,
  cosmetics: true,
  maxRegexRules: 10,
  maxRules: 100,
};

const FIXTURE = [
  '||doubleclick.net^',
  '||adservice.example.com^$third-party',
  '@@||goodsite.com/ads/allowed.js$script',
  '##.ad-banner',
  'example.com##.sponsored',
  'example.com##+js(set, adsEnabled, false)',
].join('\n');

describe('convertList', () => {
  it('converts network filters to DNR rules', async () => {
    const result = await convertList(CATEGORY, FIXTURE);
    expect(result.report.rules).toBe(3);
    expect(result.report.errors).toBe(0);

    const block = result.rules.find(
      (r) =>
        (r as { condition: { urlFilter?: string } }).condition.urlFilter === '||doubleclick.net^',
    ) as { action: { type: string } };
    expect(block.action.type).toBe('block');

    const thirdParty = result.rules.find((r) =>
      (r as { condition: { urlFilter?: string } }).condition.urlFilter?.includes('adservice'),
    ) as { condition: { domainType?: string } };
    expect(thirdParty.condition.domainType).toBe('thirdParty');

    const allow = result.rules.find(
      (r) => (r as { action: { type: string } }).action.type === 'allow',
    ) as { priority: number };
    expect(allow.priority).toBeGreaterThan(1000);
  });

  it('enforces the ruleset rule budget', async () => {
    const many = Array.from({ length: 50 }, (_, i) => `||ad${i}.example.com^`).join('\n');
    const result = await convertList({ ...CATEGORY, maxRules: 10 }, many);
    expect(result.report.rules).toBeLessThanOrEqual(10);
    expect(result.report.limited).toBeGreaterThan(0);
  });
});

describe('buildCosmeticEngine', () => {
  it('builds a deserializable cosmetic-only engine', async () => {
    const { bytes, report } = buildCosmeticEngine('ads', FIXTURE);
    expect(report.cosmeticFilters).toBe(3);

    const { FiltersEngine } = await import('@ghostery/adblocker');
    const engine = FiltersEngine.deserialize(bytes);
    const { styles } = engine.getCosmeticsFilters({
      url: 'https://example.com/',
      hostname: 'example.com',
      domain: 'example.com',
      getBaseRules: true,
      getInjectionRules: false,
      getExtendedRules: false,
      getRulesFromDOM: false,
      getRulesFromHostname: true,
    });
    expect(styles).toContain('.sponsored');
  });
});
