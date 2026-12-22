import { monthCycleRange } from './cycleRange.ts'
import type { RateTable } from './exchangeRates.ts'
import {
  compareToPrevious,
  comparisonAgainst,
  convertedNetWorthEffect,
  formatComparison,
  likeForLikeWindows,
  previousCycleKey,
  summarizeRange,
  type PeriodTransaction,
} from './periodCompare.ts'

/** Whether a change is good news for its figure; neutral when flat or there is nothing to compare. */
export type ComparisonTone = 'good' | 'bad' | 'neutral'

export interface StatComparison {
  text: string
  tone: ComparisonTone
}

export interface DashboardComparisons {
  income: StatComparison
  expenses: StatComparison
  /** How this cycle's counted rows moved net worth, converted; rows with no rate are left out. */
  netWorthChange: number
}

function toStat(current: number, previous: number, good: 'up' | 'down', against: string): StatComparison {
  const cmp = compareToPrevious(current, previous)
  const tone: ComparisonTone = cmp.pct === null || cmp.direction === 'flat' ? 'neutral' : cmp.direction === good ? 'good' : 'bad'
  return { text: formatComparison(cmp, against), tone }
}

/**
 * Home's stat cards against the previous cycle (LED-340), with the same like-for-like windows as
 * Reports (LED-237): while the cycle is open, its first N days against the first N of the last one.
 * Only rows dated up to the end of the current window count, so the figures match the cards.
 */
export function dashboardComparisons(
  transactions: PeriodTransaction[],
  selectedMonth: string,
  startDay: number,
  today: string,
  target: string,
  table: RateTable | null = null,
): DashboardComparisons {
  const previousKey = previousCycleKey(selectedMonth)
  const windows = likeForLikeWindows(monthCycleRange(selectedMonth, startDay), monthCycleRange(previousKey, startDay), today)
  const against = comparisonAgainst(previousKey, windows)
  const now = summarizeRange(transactions, windows.current.start, windows.current.end, target, table)
  const before = summarizeRange(transactions, windows.previous.start, windows.previous.end, target, table)
  let netWorthChange = 0
  for (const tx of transactions) {
    if (tx.date < windows.current.start || tx.date > windows.current.end) continue
    netWorthChange += convertedNetWorthEffect(tx, target, table) ?? 0
  }
  return {
    income: toStat(now.income, before.income, 'up', against),
    expenses: toStat(now.expenses, before.expenses, 'down', against),
    netWorthChange,
  }
}
