import { amountInCurrency, type RateTable } from './exchangeRates.ts'

export interface ImpactTx {
  type: string
  category_id: string | null
  subcategory_id?: string | null
  amount: number
  date: string
  currency: string
  exchange_rate: number | null
}

export interface ImpactBudget {
  category_id: string
  subcategory_id?: string | null
  currency: string
  amount: number
  spent?: number
  effective_amount?: number
}

export interface BudgetImpact {
  /** This entry, in the budget's currency. */
  entry: number
  /** Everything spent in the category this budget cycle, this entry included. */
  spent: number
  /** The cycle's allowance, rollover included. */
  allowance: number
  currency: string
}

/**
 * This entry's share of its category budget for the cycle it falls in — the
 * same currency conversion `sumBudgetSpend` uses. Null when there is nothing
 * honest to show: not an expense, no budget for the category, outside the
 * budget's range, an unconvertible currency, or no allowance.
 */
export function entryBudgetImpact(
  tx: ImpactTx,
  budget: ImpactBudget | null | undefined,
  range: { start: string; end: string },
  rates: RateTable | null = null,
): BudgetImpact | null {
  if (tx.type !== 'expense' || !tx.category_id || !budget) return null
  if (budget.category_id !== tx.category_id) return null
  if (budget.subcategory_id && budget.subcategory_id !== tx.subcategory_id) return null
  if (tx.date < range.start || tx.date > range.end) return null
  const entry = amountInCurrency(tx, budget.currency, rates)
  if (entry === null) return null
  const allowance = budget.effective_amount ?? budget.amount
  if (!(allowance > 0)) return null
  return { entry, spent: Math.max(budget.spent ?? 0, entry), allowance, currency: budget.currency }
}

/** The budget an entry counts toward: the one on its subcategory when there is one, else its whole category's. */
export function budgetForEntry<T extends Pick<ImpactBudget, 'category_id' | 'subcategory_id'>>(
  budgets: T[],
  entry: { category_id: string | null; subcategory_id?: string | null },
): T | undefined {
  if (!entry.category_id) return undefined
  const inCategory = budgets.filter((budget) => budget.category_id === entry.category_id)
  return (
    inCategory.find((budget) => !!budget.subcategory_id && budget.subcategory_id === entry.subcategory_id) ??
    inCategory.find((budget) => !budget.subcategory_id)
  )
}

/** What a budget has left this cycle, rollover included; negative when it is overspent, null with no allowance. */
export function budgetLeft(budget: Pick<ImpactBudget, 'amount' | 'effective_amount' | 'spent'>): number | null {
  const allowance = budget.effective_amount ?? budget.amount
  return allowance > 0 ? Math.round((allowance - (budget.spent ?? 0)) * 100) / 100 : null
}
