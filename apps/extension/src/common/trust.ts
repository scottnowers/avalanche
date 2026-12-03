/**
 * Scriptlet trust gate. Scriptlets flagged `requiresTrust` upstream can rewrite
 * network responses, set cookies and click elements, so uBlock Origin only
 * honours them from its own lists. We apply the same policy by dropping those
 * filters from the text of untrusted lists before a cosmetic engine is built.
 *
 * Keep in sync with packages/filter-compiler/src/trust.ts (the build-time
 * compiler applies the same gate to the packaged engines).
 */
import scriptlets from '@ghostery/scriptlets';

const registry = scriptlets as Record<string, { requiresTrust?: boolean }>;

export function requiresTrust(name: string): boolean {
  const key = name.endsWith('.js') ? name : `${name}.js`;
  // Unknown `trusted-*` names are refused too: an upstream rename must not open the gate.
  return registry[key]?.requiresTrust === true || key.startsWith('trusted-');
}

// uBO: `example.com##+js(name, args)`; AdGuard: `example.com#%#//scriptlet('name', args)`.
const SCRIPTLET_RE = /#(?:#\+js\(|%#\/\/scriptlet\()\s*['"]?([^,'")\s]+)/;

/** Removes filters that inject a trust-requiring scriptlet. */
export function stripTrustedScriptlets(
  text: string,
  isTrusted: (name: string) => boolean = requiresTrust,
): { text: string; removed: number } {
  let removed = 0;
  const kept = text.split('\n').filter((line) => {
    const match = SCRIPTLET_RE.exec(line);
    if (match && isTrusted(match[1]!)) {
      removed += 1;
      return false;
    }
    return true;
  });
  return { text: kept.join('\n'), removed };
}
