// Rules are tried from the top of the list down (LED-370). The list is the priority column, highest first,
// so moving a rule means writing the priorities that changed.

interface OrderedRule {
  id: string
  priority: number
}

/** The priorities to save so that `ids`, top first, is the order rules are tried in. */
export function priorityChanges(rules: readonly OrderedRule[], ids: readonly string[]): OrderedRule[] {
  const current = new Map(rules.map((rule) => [rule.id, rule.priority]))
  return ids
    .map((id, index) => ({ id, priority: ids.length - index }))
    .filter(({ id, priority }) => current.has(id) && current.get(id) !== priority)
}

/** A new rule goes on top: it was written because the ones there got something wrong. */
export function topPriority(rules: readonly OrderedRule[]): number {
  return rules.reduce((highest, rule) => Math.max(highest, rule.priority), 0) + 1
}

/** The rule for a description: of those whose keyword is in it, the one with the highest priority. */
export function matchRule<T extends { keyword: string; priority: number }>(rules: T[], description: string): T | null {
  if (!description) return null
  const lower = description.toLowerCase()
  return [...rules].sort((a, b) => b.priority - a.priority).find((rule) => lower.includes(rule.keyword)) ?? null
}
