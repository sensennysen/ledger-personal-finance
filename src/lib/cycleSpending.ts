import { countsYet } from './countsYet.ts'
import { monthCycleRange } from './cycleRange.ts'
import { formatEntryDate } from './entryDate.ts'
import { amountInCurrency, type RateTable } from './exchangeRates.ts'
import { formatCurrency } from './money.ts'
import { previousCycleKey } from './periodCompare.ts'
import { activeRecurringRows, addRecurringIntervalToDateString, type RecurringInterval } from './recurringTransactions.ts'

// Home's lead chart (LED-365): spending added up day by day through a cycle, against the one before it.

export interface SpendingRow {
  type: string
  amount: number
  currency: string
  exchange_rate?: number | null
  date: string
}

export interface CycleSpendingPoint {
  /** 1 for the cycle's first day. */
  day: number
  /** The date in the cycle on screen, or null past its last day (the one before may be longer). */
  date: string | null
  /** The matching day of the previous cycle, or null past its last day. */
  previousDate: string | null
  /** Spent up to and including this day; null after today, so the line stops there. */
  current: number | null
  previous: number | null
}

export interface CycleSpending {
  points: CycleSpendingPoint[]
  total: number
  /** What the previous cycle had spent by the same day, and that day's date. */
  previousTotal: number
  previousDate: string | null
  /** False when the previous cycle spent nothing at all: there is nothing to compare with. */
  hasPrevious: boolean
  /** The last day the current line reaches: today while the cycle is open, else its last day. */
  lastDay: number
  excludedCurrencies: string[]
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

export function daysBetween(start: string, end: string): number {
  const utc = (date: string) => {
    const [year, month, day] = date.split('-').map(Number)
    return Date.UTC(year, month - 1, day) / 86_400_000
  }
  return utc(end) - utc(start)
}

export function buildCycleSpending(
  transactions: readonly SpendingRow[],
  selectedMonth: string,
  startDay: number,
  today: string,
  base: string,
  table: RateTable | null = null,
): CycleSpending {
  const range = monthCycleRange(selectedMonth, startDay)
  const before = monthCycleRange(previousCycleKey(selectedMonth), startDay)
  const length = daysBetween(range.start, range.end) + 1
  const beforeLength = daysBetween(before.start, before.end) + 1
  const byDay = Array.from({ length }, () => 0)
  const beforeByDay = Array.from({ length: beforeLength }, () => 0)
  const excluded = new Set<string>()

  for (const tx of transactions) {
    if (tx.type !== 'expense' || !countsYet(tx.date, today)) continue
    const inCurrent = tx.date >= range.start && tx.date <= range.end
    const inPrevious = tx.date >= before.start && tx.date <= before.end
    if (!inCurrent && !inPrevious) continue
    const amount = amountInCurrency({ amount: tx.amount, currency: tx.currency, exchange_rate: tx.exchange_rate ?? null }, base, table)
    if (amount === null) {
      excluded.add(tx.currency)
      continue
    }
    if (inCurrent) byDay[daysBetween(range.start, tx.date)] += amount
    else beforeByDay[daysBetween(before.start, tx.date)] += amount
  }

  const lastDay = today < range.start ? 0 : today > range.end ? length : daysBetween(range.start, today) + 1
  const points: CycleSpendingPoint[] = []
  let total = 0
  let previous = 0
  let previousTotal = 0
  for (let index = 0; index < Math.max(length, beforeLength); index++) {
    if (index < lastDay) total += byDay[index]
    if (index < beforeLength) previous += beforeByDay[index]
    if (index < lastDay) previousTotal = previous
    points.push({
      day: index + 1,
      date: index < length ? addDays(range.start, index) : null,
      previousDate: index < beforeLength ? addDays(before.start, index) : null,
      current: index < lastDay ? total : null,
      previous: index < beforeLength ? previous : null,
    })
  }
  // A closed cycle compares with the whole of the one before it, whatever their lengths.
  if (lastDay === length) previousTotal = previous
  const matchDay = Math.min(lastDay === length ? beforeLength : lastDay, beforeLength)
  return {
    points,
    total,
    previousTotal,
    previousDate: matchDay > 0 ? addDays(before.start, matchDay - 1) : null,
    hasPrevious: previous > 0,
    lastDay,
    excludedCurrencies: [...excluded].sort(),
  }
}

/** "$120.00 less than by Nov 22": the cycle beside the one before it, called `previousName`. One still ahead only "Starts Jan 1". */
export function spendingComparison(spending: CycleSpending, currency: string, isCurrent: boolean, previousName: string, today: Date = new Date()): string {
  if (!spending.previousDate) return `Starts ${formatEntryDate(spending.points[0].date!, { today })}`
  if (!spending.hasPrevious) return `Nothing spent in ${previousName} to compare with`
  const diff = spending.total - spending.previousTotal
  const against = isCurrent ? `by ${formatEntryDate(spending.previousDate, { today })}` : `in ${previousName}`
  if (Math.abs(diff) < 0.005) return `The same as ${against}`
  return `${formatCurrency(Math.abs(diff), currency)} ${diff > 0 ? 'more' : 'less'} than ${against}`
}

/**
 * The paydays to mark on the chart: income that already arrived from a repeating or salary entry, and the
 * dates a repeating income is still due, as days of the cycle.
 */
export function paydaysInCycle(
  rows: readonly { type: string; date: string; payday: boolean }[],
  selectedMonth: string,
  startDay: number,
): number[] {
  const range = monthCycleRange(selectedMonth, startDay)
  const days = new Set<number>()
  for (const row of rows) {
    if (row.type !== 'income' || !row.payday || row.date < range.start || row.date > range.end) continue
    days.add(daysBetween(range.start, row.date) + 1)
  }
  return [...days].sort((a, b) => a - b)
}

interface PaydayRow {
  type: string
  date: string
  category_id: string | null
  is_recurring: boolean
  recurrence_interval: RecurringInterval | null
  recurrence_end_date: string | null
  recurrence_next_posted?: boolean
}

/** Every payday of a cycle: salary and repeating income that arrived, and each date a repeating income is still due. */
export function cyclePaydays(
  transactions: readonly PaydayRow[],
  salaryCategoryIds: ReadonlySet<string>,
  selectedMonth: string,
  startDay: number,
): number[] {
  const { end } = monthCycleRange(selectedMonth, startDay)
  const rows = transactions.map(({ type, date, is_recurring, category_id }) => ({
    type,
    date,
    payday: is_recurring || salaryCategoryIds.has(category_id ?? ''),
  }))
  for (const tx of activeRecurringRows([...transactions])) {
    if (tx.type !== 'income') continue
    const last = tx.recurrence_end_date && tx.recurrence_end_date < end ? tx.recurrence_end_date : end
    let due = addRecurringIntervalToDateString(tx.date, tx.recurrence_interval)
    while (due <= last) {
      rows.push({ type: 'income', date: due, payday: true })
      due = addRecurringIntervalToDateString(due, tx.recurrence_interval)
    }
  }
  return paydaysInCycle(rows, selectedMonth, startDay)
}

/** What Coming up says under its rows: the money going out, and from which payday it is counted. */
export function comingUpDue(rows: readonly { type: 'income' | 'expense'; amount: number | null; date: string }[]): { total: number; afterPayday: boolean; until: string } | null {
  const lastIncome = rows.map((row) => row.type).lastIndexOf('income')
  const afterPayday = lastIncome >= 0 && lastIncome < rows.length - 1
  const counted = (afterPayday ? rows.slice(lastIncome + 1) : rows).filter((row) => row.type === 'expense' && row.amount !== null)
  if (counted.length === 0) return null
  return {
    total: counted.reduce((sum, row) => sum + (row.amount ?? 0), 0),
    afterPayday,
    until: counted[counted.length - 1].date,
  }
}
