import { countedEnd } from './countsYet.ts'
import { monthCycleRange } from './cycleRange.ts'
import { formatEntryDate } from './entryDate.ts'
import type { RateTable } from './exchangeRates.ts'
import { formatCurrency } from './money.ts'
import { signPrefix } from './netSign.ts'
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
 * Only rows that count by today do, so the figures match the cards. None of a cycle that is still ahead does, and it
 * has nothing to compare.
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
  const cycle = monthCycleRange(selectedMonth, startDay)
  const windows = likeForLikeWindows(cycle, monthCycleRange(previousKey, startDay), today)
  const end = countedEnd(windows.current.end, today)
  const now = summarizeRange(transactions, windows.current.start, end, target, table)
  const before = summarizeRange(transactions, windows.previous.start, windows.previous.end, target, table)
  let netWorthChange = 0
  for (const tx of transactions) {
    if (tx.date < windows.current.start || tx.date > end) continue
    netWorthChange += convertedNetWorthEffect(tx, target, table) ?? 0
  }
  if (today < cycle.start) {
    const starts = { text: `Starts ${formatEntryDate(cycle.start, { today: new Date(`${today}T00:00:00`) })}`, tone: 'neutral' } as const
    return { income: starts, expenses: starts, netWorthChange }
  }
  const against = comparisonAgainst(previousKey, windows)
  return {
    income: toStat(now.income, before.income, 'up', against),
    expenses: toStat(now.expenses, before.expenses, 'down', against),
    netWorthChange,
  }
}

/** "+$45.75 this cycle": what the net worth card says under its figure. `when` is "this cycle" or "in November 2026". */
export function netWorthChangeLabel(change: number, currency: string, when: string): string {
  return `${Math.abs(change) < 0.005 ? 'No change' : `${signPrefix(change)}${formatCurrency(Math.abs(change), currency)}`} ${when}`
}
