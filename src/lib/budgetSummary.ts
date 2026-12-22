import { budgetUsage } from './budgetUsage.ts'
import { daysBetween } from './cycleSpending.ts'
import type { BudgetHistoryEntry } from '../types/index.ts'

// Pure figures for the Budgets page (LED-139, LED-369): the cycle's totals, the % used ordering and
// the past cycles. No app imports, so node --test loads it.

export interface SummaryBudget {
  id: string
  name: string
  currency: string
  period: string
  amount: number
  spent?: number
  /** Spend dated later in the period, not in `spent` yet (LED-238). */
  scheduled?: number
  effective_amount?: number
  category?: { name: string; icon?: string | null; type?: string | null } | null
}

const effectiveOf = (budget: SummaryBudget) => budget.effective_amount ?? budget.amount
const spentOf = (budget: SummaryBudget) => budget.spent ?? 0

export interface BudgetSummary {
  budgeted: number
  spent: number
  /** Scheduled spend in the counted budgets: dated later this cycle, not in `spent` yet (LED-238). */
  scheduled: number
  remaining: number
  /** Budgets counted in the tiles. */
  counted: number
  overCount: number
  overNames: string[]
  /** Not counted: another currency cannot be added to these totals. */
  otherCurrency: number
  /** Not counted: only monthly budgets belong to a cycle. */
  otherPeriod: number
  /** Not counted: an income-category budget isn't spending, so it doesn't belong in Budgeted/Remaining (LED-181 item, OD-8). */
  otherType: number
}

/**
 * Totals for the cycle on screen. Only monthly budgets in `currency` against an expense
 * (or "both") category are added together; anything else is counted separately so the
 * tiles can say what they leave out.
 */
export function summarizeBudgets(budgets: SummaryBudget[], currency: string): BudgetSummary {
  const summary: BudgetSummary = {
    budgeted: 0,
    spent: 0,
    scheduled: 0,
    remaining: 0,
    counted: 0,
    overCount: 0,
    overNames: [],
    otherCurrency: 0,
    otherPeriod: 0,
    otherType: 0,
  }
  for (const budget of budgets) {
    if (budget.period !== 'monthly') {
      summary.otherPeriod += 1
      continue
    }
    if (budget.currency !== currency) {
      summary.otherCurrency += 1
      continue
    }
    if (budget.category?.type === 'income') {
      summary.otherType += 1
      continue
    }
    const limit = effectiveOf(budget)
    const spent = spentOf(budget)
    summary.counted += 1
    summary.budgeted += limit
    summary.spent += spent
    summary.scheduled += budget.scheduled ?? 0
    if (spent > limit) {
      summary.overCount += 1
      summary.overNames.push(budget.category?.name ?? budget.name)
    }
  }
  summary.remaining = summary.budgeted - summary.spent
  return summary
}

/**
 * Most used first (4b: "Sorted by % used"). A zero limit with spending has no
 * finite percentage and goes to the top. Ties keep the incoming order.
 */
export function sortByUsage<T extends SummaryBudget>(budgets: T[]): T[] {
  const rank = (budget: T) => {
    const { usedPct } = budgetUsage(spentOf(budget), effectiveOf(budget))
    return usedPct === null ? Number.POSITIVE_INFINITY : usedPct
  }
  return budgets
    .map((budget, index) => ({ budget, index, rank: rank(budget) }))
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map((row) => row.budget)
}

export interface PastCycles {
  /** First day of each closed cycle shown, oldest first. */
  starts: string[]
  /** One row per budget; a cell is null for a cycle the budget has no record of. */
  rows: { id: string; name: string; currency: string; cells: ({ spent: number; left: number } | null)[] }[]
  /** Each cycle across every budget, for phones. */
  totals: { start: string; spent: Record<string, number>; over: { name: string; by: number; currency: string }[] }[]
}

/** The last `limit` closed cycles of every budget side by side. What was left counts the balance carried in. */
export function pastCycles(
  budgets: (Pick<SummaryBudget, 'id' | 'name' | 'currency'> & { history?: BudgetHistoryEntry[] })[],
  limit = 3,
): PastCycles {
  const starts = [...new Set(budgets.flatMap((budget) => (budget.history ?? []).map((entry) => entry.period_start)))].sort().slice(-limit)
  const rows = budgets.map(({ id, name, currency, history = [] }) => ({
    id,
    name,
    currency,
    cells: starts.map((start) => {
      const entry = history.find((candidate) => candidate.period_start === start)
      return entry ? { spent: entry.spent_amount, left: entry.budget_amount + entry.rollover_in - entry.spent_amount } : null
    }),
  }))
  const totals = starts.map((start, index) => {
    const spent: Record<string, number> = {}
    const over: PastCycles['totals'][number]['over'] = []
    for (const row of rows) {
      const cell = row.cells[index]
      if (!cell) continue
      spent[row.currency] = (spent[row.currency] ?? 0) + cell.spent
      if (cell.left < 0) over.push({ name: row.name, by: -cell.left, currency: row.currency })
    }
    return { start, spent, over }
  })
  return { starts, rows, totals }
}

/** Days from `today` to the cycle's last day, or null when `today` is outside the cycle. */
export function cycleDaysLeft(start: string, end: string, today: string): number | null {
  if (today < start || today > end) return null
  return daysBetween(today, end)
}

/** Where today falls between the two dates, 0 to 100, for the mark on a budget's bar; null outside them. */
export function cycleMark(start: string, end: string, today: string): number | null {
  const left = cycleDaysLeft(start, end, today)
  if (left === null) return null
  const length = daysBetween(start, end) + 1
  return ((length - left) / length) * 100
}
