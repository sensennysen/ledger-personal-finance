import type { LoanPurchase } from '@/types'
import { addMonthsClamped, roundMoney, type LoanDeadline, type LoanInstallment } from './loanInstallments.ts'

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

/** "Feb 2028" for a "YYYY-MM" month or a "YYYY-MM-DD" date. */
export function formatMonthYear(month: string): string {
  const [year, number] = month.split('-').map(Number)
  return new Date(year, number - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

/** The largest items of a deadline, and the rest behind "N more". A single leftover isn't worth hiding. */
export function splitDueItems<T extends Pick<LoanInstallment, 'remainingAmount'>>(items: T[], shown = 4): { top: T[]; rest: T[] } {
  const sorted = [...items].sort((left, right) => right.remainingAmount - left.remainingAmount)
  const cut = sorted.length <= shown + 1 ? sorted.length : shown
  return { top: sorted.slice(0, cut), rest: sorted.slice(cut) }
}
