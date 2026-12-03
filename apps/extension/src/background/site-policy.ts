/**
 * Effective-level resolution (ADR-0005):
 *   global off → dormant everywhere
 *   per-site override → restricted (whiteout) → trusted (dormant) → global default
 *
 * DORMANT means no filtering at all, so a site that resolves to it (by trust
 * or by a per-site override) also gets a network bypass rule: see bypassHosts.
 */
import type { Level } from '../common/constants';
import type { Settings, SitePolicies } from '../common/settings';

export interface EffectivePolicy {
  level: Level;
  siteOverride: boolean;
  trusted: boolean;
  restricted: boolean;
}

/** Normalizes a URL or hostname to the hostname policies are keyed by. */
export function policyHostname(urlOrHost: string): string | null {
  try {
    const host = urlOrHost.includes('://') ? new URL(urlOrHost).hostname : urlOrHost;
    return host.toLowerCase().replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}

/** Returns the policy entry hostname matching `hostname`, honoring parent domains. */
function matchDomain<T>(map: Record<string, T>, hostname: string): T | undefined {
  let candidate = hostname;
  for (;;) {
    const hit = map[candidate];
    if (hit !== undefined) return hit;
    const dot = candidate.indexOf('.');
    if (dot === -1) return undefined;
    candidate = candidate.slice(dot + 1);
  }
}

export function resolveEffectivePolicy(
  settings: Settings,
  policies: SitePolicies,
  urlOrHost: string | null,
): EffectivePolicy {
  const none: EffectivePolicy = {
    level: settings.enabled ? settings.globalLevel : 'dormant',
    siteOverride: false,
    trusted: false,
    restricted: false,
  };
  if (!urlOrHost) return none;
  const hostname = policyHostname(urlOrHost);
  if (!hostname) return none;

  const trusted = matchDomain(policies.trusted, hostname) !== undefined;
  const restricted = matchDomain(policies.restricted, hostname) !== undefined;
  const override = matchDomain(policies.siteLevels, hostname);

  if (!settings.enabled) {
    return { level: 'dormant', siteOverride: false, trusted, restricted };
  }
  if (override !== undefined) {
    return { level: override, siteOverride: true, trusted, restricted };
  }
  if (restricted) {
    return { level: 'whiteout', siteOverride: false, trusted, restricted };
  }
  if (trusted) {
    return { level: 'dormant', siteOverride: false, trusted, restricted };
  }
  return { ...none, trusted, restricted };
}

/**
 * Hostnames that need a dynamic allowAllRequests rule: trusted sites and sites
 * overridden to DORMANT. A trusted site overridden to an active level is left
 * out, because the override wins.
 */
export function bypassHosts(policies: SitePolicies): string[] {
  const hosts = new Set<string>();
  for (const hostname of Object.keys(policies.trusted)) {
    const override = policies.siteLevels[hostname];
    if (override === undefined || override === 'dormant') hosts.add(hostname);
  }
  for (const [hostname, level] of Object.entries(policies.siteLevels)) {
    if (level === 'dormant') hosts.add(hostname);
  }
  return [...hosts].sort();
}
