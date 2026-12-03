/**
 * Filter list text → DNR ruleset JSON. Wraps @adguard/tsurlfilter's
 * DeclarativeFilterConverter (ADR-0002) so the converter can be swapped in
 * this one file if the API churns again (it was dropped upstream in v6).
 */
import { DeclarativeFilterConverter, Filter } from '@adguard/tsurlfilter/es/declarative-converter';
import { FilterList } from '@adguard/tsurlfilter';

import type { CategorySpec } from './sources.ts';

export interface ConvertedRuleset {
  categoryId: string;
  /** Chrome DNR rules, ready to serialize as the ruleset JSON file. */
  rules: object[];
  report: RulesetReport;
}

export interface RulesetReport {
  rules: number;
  regexRules: number;
  /** Rules dropped because of ruleset limits. */
  limited: number;
  /** Source rules that could not be converted (unsupported syntax etc.). */
  errors: number;
  sampleErrors: string[];
}

let nextFilterId = 1;

/**
 * Convert the concatenated raw text of a category's lists into one DNR ruleset.
 */
export async function convertList(
  category: CategorySpec,
  rawText: string,
): Promise<ConvertedRuleset> {
  const converter = new DeclarativeFilterConverter();
  const filter = new Filter(
    nextFilterId++,
    { getContent: async () => new FilterList(rawText) },
    true,
  );

  const result = await converter.convertStaticRuleSet(filter, {
    maxNumberOfRules: category.maxRules,
    maxNumberOfRegexpRules: category.maxRegexRules,
  });

  const rules = await result.ruleSet.getDeclarativeRules();

  return {
    categoryId: category.id,
    rules,
    report: {
      rules: result.ruleSet.getRulesCount(),
      regexRules: result.ruleSet.getRegexpRulesCount(),
      limited: result.limitations.length,
      errors: result.errors.length,
      sampleErrors: result.errors.slice(0, 5).map((e) => String(e.message ?? e)),
    },
  };
}
