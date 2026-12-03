import { describe, expect, it } from 'vitest';

import { requiresTrust, stripTrustedScriptlets } from '../trust';

describe('scriptlet trust gate (runtime copy)', () => {
  it('matches the upstream requiresTrust flag', () => {
    expect(requiresTrust('trusted-replace-fetch-response')).toBe(true);
    expect(requiresTrust('prevent-clipboard-write')).toBe(true);
    expect(requiresTrust('abort-current-script')).toBe(false);
  });

  it('strips only trust-requiring injections', () => {
    const { text, removed } = stripTrustedScriptlets(
      ['a.com##+js(trusted-set-cookie, a, b)', 'a.com##+js(acs, eval)', 'a.com##.ad'].join('\n'),
    );
    expect(removed).toBe(1);
    expect(text).toBe('a.com##+js(acs, eval)\na.com##.ad');
  });
});
