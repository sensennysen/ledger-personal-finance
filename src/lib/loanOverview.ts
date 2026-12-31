import type { LoanPaymentAllocation, LoanPurchase } from '@/types'
import { addMonthsClamped, getPurchaseInstallments, roundMoney, type LoanDeadline, type LoanInstallment } from './loanInstallments.ts'
import { formatNumber } from './money.ts'

/** The figures and the purchase order on a loan's Overview (LED-355). */

export interface LoanMonthTotal {
  /** "YYYY-MM" */
  month: string
  total: number
}

/**
 * What is left to pay in each calendar month, earliest first. Purchases can fall due on different
 * days, so a month adds up all of its deadlines. A month with nothing due has no entry.
 */
export function monthlyTotals(deadlines: Pick<LoanDeadline, 'dueDate' | 'total'>[]): LoanMonthTotal[] {
  const months = new Map<string, number>()
  for (const { dueDate, total } of deadlines) {
    const month = dueDate.slice(0, 7)
    months.set(month, roundMoney((months.get(month) ?? 0) + total))
  }
  return [...months.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([month, total]) => ({ month, total }))
}

/** The month ("YYYY-MM") of the last installment still to pay, or null when none is left. */
export function debtFreeMonth(deadlines: Pick<LoanDeadline, 'dueDate'>[]): string | null {
  return deadlines.reduce<string | null>((last, { dueDate }) => {
    const month = dueDate.slice(0, 7)
    return last === null || month > last ? month : last
  }, null)
}

/** The due date of a purchase's last installment. */
export function purchaseEndDate(purchase: Pick<LoanPurchase, 'first_due_date' | 'term_months'>): string {
  return addMonthsClamped(purchase.first_due_date, Math.max(0, purchase.term_months - 1))
}

type Balance = Pick<LoanPurchase, 'total_payable' | 'remaining_balance'>

function remainingOf(purchase: Balance): number {
  return purchase.remaining_balance ?? purchase.total_payable
}

export function isPaidOff(purchase: Balance): boolean {
  return remainingOf(purchase) <= 0
}

export interface PurchaseSplit<T> {
  active: T[]
  paidOff: T[]
  /** The active purchases' installments added up. */
  monthlyTotal: number
  remainingTotal: number
  /** What the paid-off purchases cost in full. */
  paidOffTotal: number
}

export function splitPurchases<T extends Balance & Pick<LoanPurchase, 'monthly_installment'>>(
  purchases: T[],
): PurchaseSplit<T> {
  const active = purchases.filter((purchase) => !isPaidOff(purchase))
  const paidOff = purchases.filter(isPaidOff)
  const sum = (list: T[], value: (purchase: T) => number) =>
    roundMoney(list.reduce((total, purchase) => total + value(purchase), 0))
  return {
    active,
    paidOff,
    monthlyTotal: sum(active, (purchase) => purchase.monthly_installment),
    remainingTotal: sum(active, remainingOf),
    paidOffTotal: sum(paidOff, (purchase) => purchase.total_payable),
  }
}

export type PurchaseSort = 'ends' | 'remaining' | 'newest'

type Sortable = Balance & Pick<LoanPurchase, 'name' | 'first_due_date' | 'term_months'>

/** "Newest" goes by first due date: imported purchases are all created on the same day. */
const COMPARE: Record<PurchaseSort, (left: Sortable, right: Sortable) => number> = {
  ends: (left, right) => purchaseEndDate(left).localeCompare(purchaseEndDate(right)),
  remaining: (left, right) => remainingOf(right) - remainingOf(left),
  newest: (left, right) => right.first_due_date.localeCompare(left.first_due_date),
}

/** A sorted copy; ties go by name. */
export function sortPurchases<T extends Sortable>(purchases: T[], sort: PurchaseSort = 'ends'): T[] {
  return [...purchases].sort((left, right) => COMPARE[sort](left, right) || left.name.localeCompare(right.name))
}

/** "1.25% a month", with every decimal the rate was saved with (four at most). */
export function monthlyRateLabel(rate: number): string {
  return `${formatNumber(rate, { maximumFractionDigits: 4 })}% a month`
}

/** "Feb 2028" for a "YYYY-MM" month or a "YYYY-MM-DD" date. */
export function formatMonthYear(month: string): string {
  const [year, number] = month.split('-').map(Number)
  return new Date(year, number - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

/** The largest items of a deadline, and the rest behind "N more". A single leftover isn't worth hiding; `shown` 0 folds them all. */
export function splitDueItems<T extends Pick<LoanInstallment, 'remainingAmount'>>(items: T[], shown = 4): { top: T[]; rest: T[] } {
  const sorted = [...items].sort((left, right) => right.remainingAmount - left.remainingAmount)
  const cut = shown > 0 && sorted.length <= shown + 1 ? sorted.length : shown
  return { top: sorted.slice(0, cut), rest: sorted.slice(cut) }
}

/** One entry per month from the first to the last, with zero where nothing is due, so a chart keeps time in proportion. */
export function fillMonths(months: LoanMonthTotal[]): LoanMonthTotal[] {
  if (months.length === 0) return []
  const totals = new Map(months.map(({ month, total }) => [month, total]))
  const last = months[months.length - 1].month
  const filled: LoanMonthTotal[] = []
  for (let month = months[0].month; month <= last; month = addMonthsClamped(`${month}-01`, 1).slice(0, 7)) {
    filled.push({ month, total: totals.get(month) ?? 0 })
  }
  return filled
}

/**
 * The lower amount the payments settle at: the start of the longest run of equal months below what is
 * due first, or the next drop when no amount repeats. Null when they never go down.
 */
export function paymentDrop(months: LoanMonthTotal[]): LoanMonthTotal | null {
  let best: LoanMonthTotal | null = null
  let bestLength = 0
  for (let start = 0; start < months.length;) {
    let end = start + 1
    while (end < months.length && months[end].total === months[start].total) end += 1
    if (months[start].total < months[0].total && end - start > bestLength) {
      best = months[start]
      bestLength = end - start
    }
    start = end
  }
  return best
}

/**
 * What every month asks for when they all ask for the same with no month skipped, else null. The last month
 * may differ by a rounding remainder, under 1%.
 */
export function constantPayment(months: LoanMonthTotal[]): number | null {
  if (months.length === 0) return 0
  const [{ total }] = months
  const filled = fillMonths(months)
  return filled.every((month, index) =>
    month.total === total || (index === filled.length - 1 && Math.abs(month.total - total) < total / 100)) ? total : null
}

/** The chart's caption: "Drops to $232.08 in July", with the year once the month is a year or more out. */
export function describePayments(months: LoanMonthTotal[], format: (amount: number) => string): string {
  if (months.length === 0) return ''
  const first = months[0].month
  const drop = paymentDrop(months)
  if (!drop) {
    const last = formatMonthYear(months[months.length - 1].month)
    return months.every(({ total }) => total === months[0].total) ? `The same each month until ${last}` : `Ends in ${last}`
  }
  const withYear = drop.month >= addMonthsClamped(`${first}-01`, 12).slice(0, 7)
  const [year, number] = drop.month.split('-').map(Number)
  const name = new Date(year, number - 1, 1).toLocaleDateString('en-US', { month: 'long', ...(withYear ? { year: 'numeric' } : {}) })
  return `Drops to ${format(drop.total)} in ${name}`
}

/** What is repaid, in whole percent. 100 is only for a loan with nothing left to pay. */
export function repaidShare(pct: number): number {
  return pct < 100 ? Math.min(99, Math.round(pct)) : 100
}

/** How many of a purchase's installments are paid in full. */
export function paidInstallments(purchase: LoanPurchase, allocations: LoanPaymentAllocation[]): number {
  return getPurchaseInstallments(purchase, allocations).filter((installment) => installment.remainingAmount <= 0).length
}

/** Purchases whose name or category contains the query, in any case; all of them for an empty one. */
export function matchPurchases<T extends { name: string; category?: { name: string } | null }>(purchases: T[], query: string): T[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return purchases
  return purchases.filter((purchase) => purchase.name.toLowerCase().includes(needle) || (purchase.category?.name.toLowerCase().includes(needle) ?? false))
}
