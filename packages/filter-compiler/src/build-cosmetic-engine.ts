/**
 * Filter list text → serialized cosmetic-only FiltersEngine blob (ADR-0001).
 * Network filters are stripped: DNR owns network blocking; these engines only
 * answer cosmetic queries (element hiding, procedural filters, scriptlets).
 * One engine per category so category toggles govern cosmetics too.
 */
import { FiltersEngine } from '@ghostery/adblocker';

export interface BuiltEngine {
  categoryId: string;
  bytes: Uint8Array;
  report: { cosmeticFilters: number; bytes: number };
}

export function buildCosmeticEngine(categoryId: string, rawText: string): BuiltEngine {
  const engine = FiltersEngine.parse(rawText, {
    loadNetworkFilters: false,
    loadCosmeticFilters: true,
    loadGenericCosmeticsFilters: true,
    loadExtendedSelectors: true,
    enableHtmlFiltering: false,
    enableMutationObserver: true,
    enableCompression: false,
    loadCSPFilters: false,
  });
  const bytes = engine.serialize();
  return {
    categoryId,
    bytes,
    report: { cosmeticFilters: engine.cosmetics.getFilters().length, bytes: bytes.byteLength },
  };
}
