// Candidate rows (alan, 2026-12-08, audit H4): a row used to show up to eight equal-weight tags on one line. They are
// the same tags in the same order, shown in two groups: what decides the pick (pool tier, saved or proposed synergy,
// best fix / fit, counter, theoretical, risk) beside the name, and the pro record (pro games, priority, first rotation,
// blind, usage, comp responses) on its own quieter line. Grouping is display only: nothing is added, removed, renamed
// or reordered inside a group, and no score or row order reads it.
const DECISION = /^(tier|syn|fix|fit|counter|risk|theory)(\s|$)/;

/** Whether a chip (by its key, e.g. "syn default", "tier out", "prio") belongs beside the name. */
export const isDecisionChip = (key: string): boolean => DECISION.test(key);

/** The two groups, each in the order given. */
export function groupChips<T extends { key: string }>(chips: readonly T[]): { decide: T[]; record: T[] } {
  return { decide: chips.filter((c) => isDecisionChip(c.key)), record: chips.filter((c) => !isDecisionChip(c.key)) };
}
