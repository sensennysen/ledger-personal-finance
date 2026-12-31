import type { Budget } from '../types/index.ts'
import { getBudgetCycleRange } from './budgetCycle.ts'
import { buildBudgetHistory, type PeriodSpend } from './budgetHistory.ts'
import { budgetAllowance, canRollover, type DeficitBehaviour } from './budgetRollover.ts'
import { sumBudgetSpend, type BudgetSpendTx } from './budgetSpend.ts'
import { countedEnd } from './countsYet.ts'
import { monthCycleRange } from './cycleRange.ts'
import type { RateTable } from './exchangeRates.ts'
import { shiftMonthKey } from './overspending.ts'

// What each budget on Budgets, Home and an entry's page has spent, and what its earlier cycles carry into this one.
// No app imports, so node --test loads it.

type FigureBudget = Pick<
  Budget,
  'category_id' | 'subcategory_id' | 'amount' | 'currency' | 'period' | 'start_date' | 'rollover_enabled'
>

export type BudgetFigures = Required<Pick<
  Budget,
  'spent' | 'scheduled' | 'unrated_currencies' | 'rollover_amount' | 'effective_amount' | 'history' | 'period_spends'
>>

/**
 * The first date whose expenses the figures of `budgets` need. 13 months cover this cycle's periods and the history. A
 * monthly budget needs every cycle since it was made: one left out would carry over as if nothing was spent in it.
 */
export function budgetExpensesFrom(budgets: Pick<Budget, 'period' | 'start_date'>[], month: string): string {
  const made = budgets.filter((budget) => canRollover(budget.period)).map((budget) => budget.start_date.slice(0, 7))
  return `${[shiftMonthKey(month, -13), ...made].sort()[0]}-01`
}

/** One budget's figures for the cycle `month` ("YYYY-MM"), from the expenses since budgetExpensesFrom. */
export function budgetFigures(
  budget: FigureBudget,
  expenses: BudgetSpendTx[],
  { month, startDay, today, behaviour, rates }: {
    month: string
    startDay: number
    /** "YYYY-MM-DD". Rows dated later are scheduled: shown apart, and counted from their date (LED-238). */
    today: string
    behaviour: DeficitBehaviour
    rates: RateTable | null
  },
): BudgetFigures {
  const { start, end } = getBudgetCycleRange(budget.period, month, startDay, new Date(`${today}T00:00:00`))
  const counted = countedEnd(end, today)
  const { spent, unrated } = sumBudgetSpend(expenses, budget, start, counted, rates)
  const later = expenses.filter((tx) => tx.date > counted)
  const { spent: scheduled, unrated: scheduledUnrated } = sumBudgetSpend(later, budget, start, end, rates)

  // The cycles it has closed, from the one that starts in the month it was made.
  const periods: PeriodSpend[] = []
  if (canRollover(budget.period)) {
    for (let key = budget.start_date.slice(0, 7); key < month; key = shiftMonthKey(key, 1)) {
      const cycle = monthCycleRange(key, startDay)
      periods.push({
        period_start: cycle.start,
        period_end: cycle.end,
        spent: sumBudgetSpend(expenses, budget, cycle.start, cycle.end, rates).spent,
      })
    }
  }
  const rolloverActive = budget.rollover_enabled && canRollover(budget.period)
  const { history, carriedIn } = buildBudgetHistory(periods, budget.amount, budget.currency, rolloverActive, behaviour)

  return {
    spent,
    scheduled,
    unrated_currencies: [...new Set([...unrated, ...scheduledUnrated])].sort(),
    rollover_amount: carriedIn,
    effective_amount: budgetAllowance(budget.amount, carriedIn, rolloverActive).effective,
    history: history.slice(-6),
    // Every closed period's spend, so the form can replay Carried in for an edited amount.
    period_spends: periods.map((period) => period.spent),
  }
}
