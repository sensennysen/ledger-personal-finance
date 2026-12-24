export interface BudgetUsage {
  /** The true share of the limit spent, rounded; null when a zero limit has spending. */
  usedPct: number | null
  /** The bar fill, held to 0–100 so an overspend fills it without overflowing. */
  barPct: number
  over: boolean
}

export function budgetUsage(spent: number, effective: number): BudgetUsage {
  const over = spent > effective
  if (effective <= 0) {
    return { usedPct: spent > 0 ? null : 0, barPct: spent > 0 ? 100 : 0, over }
  }
  const raw = (spent / effective) * 100
  return { usedPct: Math.round(raw), barPct: Math.min(Math.max(raw, 0), 100), over }
}

/** Percent of the limit above which a budget bar turns from fine to close. */
export const BUDGET_WARNING_THRESHOLD = 80

/**
 * What Home says about a budget, or null for nothing. A budget spent to the cent has reached its limit
 * and is not over it, as on Budgets and Reports. Whole cents, so 0.1 + 0.2 is not over 0.3.
 */
export function budgetAlert(spent: number, effective: number): 'over' | 'reached' | 'close' | null {
  if (effective <= 0) return null
  const left = Math.round(effective * 100) - Math.round(spent * 100)
  if (left < 0) return 'over'
  if (left === 0) return 'reached'
  return (spent / effective) * 100 >= BUDGET_WARNING_THRESHOLD ? 'close' : null
}

export type BudgetTone = 'income' | 'gold' | 'expense'

/** Fine while at or under the threshold, gold above it, expense when over budget. */
export function budgetTone(pct: number, over: boolean): BudgetTone {
  if (over || pct > 100) return 'expense'
  return pct > BUDGET_WARNING_THRESHOLD ? 'gold' : 'income'
}

/** The meter's tone for a budget: brand while fine, gold near the limit, red over it (LED-364). */
export function budgetMeterTone(pct: number, over: boolean): 'fine' | 'near' | 'over' {
  const tone = budgetTone(pct, over)
  return tone === 'expense' ? 'over' : tone === 'gold' ? 'near' : 'fine'
}
