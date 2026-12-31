// What came in and went out of a cycle, and of the ones before it, for Home. Pure: relative imports only, so
// `node --test` can load it.

import { countedEnd, countsYet } from './countsYet.ts'
import { monthCycleRange } from './cycleRange.ts'
import type { RateTable } from './exchangeRates.ts'
import { cycleMonthLabel, summarizeRange, type PeriodTransaction } from './periodCompare.ts'

export interface CycleTotals {
  income: number
  expenses: number
  net: number
  /** Income and expenses dated later in the cycle: scheduled, not yet counted above (LED-238). */
  upcomingIncome: number
  upcomingExpenses: number
  /** Currencies left out of every figure because no rate converts them. */
  excludedCurrencies: string[]
}

export function cycleTotals(
  transactions: PeriodTransaction[],
  cycle: { start: string; end: string },
  today: string,
  baseCurrency: string,
  table: RateTable | null = null,
): CycleTotals {
  const counted = summarizeRange(transactions, cycle.start, countedEnd(cycle.end, today), baseCurrency, table)
  const scheduled = summarizeRange(transactions.filter((tx) => !countsYet(tx.date, today)), cycle.start, cycle.end, baseCurrency, table)
  return {
    income: counted.income,
    expenses: counted.expenses,
    net: counted.net,
    upcomingIncome: scheduled.income,
    upcomingExpenses: scheduled.expenses,
    excludedCurrencies: [...new Set([...counted.excludedCurrencies, ...scheduled.excludedCurrencies])].sort(),
  }
}

export interface CycleFlow {
  /** "Dec". */
  label: string
  income: number
  expenses: number
}

/** The cycle on screen and those before it, `count` in all and the oldest first. An open one counts up to today. */
export function recentCycles(
  transactions: PeriodTransaction[],
  count: number,
  selectedMonth: string,
  startDay: number,
  today: string,
  baseCurrency: string,
  table: RateTable | null = null,
): { cycles: CycleFlow[]; excludedCurrencies: string[] } {
  const [year, month] = selectedMonth.split('-').map(Number)
  const excluded = new Set<string>()
  const cycles = Array.from({ length: count }, (_, index) => {
    const first = new Date(year, month - count + index, 1)
    const key = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`
    const { start, end } = monthCycleRange(key, startDay)
    const { income, expenses, excludedCurrencies } = summarizeRange(transactions, start, countedEnd(end, today), baseCurrency, table)
    for (const code of excludedCurrencies) excluded.add(code)
    return { label: cycleMonthLabel(key), income, expenses }
  })
  // Cycles from before the first entry say nothing, so the average and the bars start where the records do.
  const first = cycles.findIndex((cycle) => cycle.income > 0 || cycle.expenses > 0)
  return { cycles: first > 0 ? cycles.slice(first) : cycles, excludedCurrencies: [...excluded].sort() }
}

/** What a cycle spends on average. The last one is left out while it is still open. */
export function averageSpending(cycles: readonly CycleFlow[], lastIsOpen: boolean): number {
  const closed = lastIsOpen ? cycles.slice(0, -1) : cycles
  return closed.length > 0 ? closed.reduce((sum, cycle) => sum + cycle.expenses, 0) / closed.length : 0
}
