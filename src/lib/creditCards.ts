import type { Account } from '@/types'
import { getLoanAmountOwed, normalizeLiabilityBalanceForStorage } from './loans.ts'

export interface BalanceSummary {
  totalAssets: number
  totalCreditCardDebt: number
  totalLoanDebt: number
  netWorth: number
}

export function getCreditCardSpending(account: Account): number {
  if (account.type !== 'credit_card') return 0
  // Credit card balance is stored as a liability:
  //   0 = nothing owed
  //  -4000 = you currently owe 4,000
  // Spending / utilization should treat "how much you owe" as a positive number.
  return Math.max(0, -account.balance)
}

export function getCreditCardNetWorthContribution(account: Account): number {
  // Net worth sums account balances directly.
  // For credit cards, balance is negative (liability) so it subtracts from net worth.
  return account.balance
}

export function getAccountAssetBalance(account: Account): number {
  if (account.type === 'credit_card' || account.type === 'loan') {
    // A positive balance on a card or loan is a credit. Amounts owed count as debt.
    return Math.max(0, account.balance)
  }
  return account.balance
}

export function getAccountNetWorthContribution(account: Account): number {
  return account.type === 'credit_card' || account.type === 'loan'
    ? getCreditCardNetWorthContribution(account)
    : account.balance
}

export function getBalanceSummary(accounts: Account[]): BalanceSummary {
  return accounts.reduce<BalanceSummary>(
    (summary, account) => {
      summary.totalAssets += getAccountAssetBalance(account)
      summary.totalCreditCardDebt += getCreditCardSpending(account)
      summary.totalLoanDebt += getLoanAmountOwed(account)
      summary.netWorth += getAccountNetWorthContribution(account)
      return summary
    },
    { totalAssets: 0, totalCreditCardDebt: 0, totalLoanDebt: 0, netWorth: 0 },
  )
}

export function normalizeCreditCardBalanceForStorage<T extends { type: string; balance: number }>(values: T): T {
  return normalizeLiabilityBalanceForStorage(values)
}

export function getCreditCardAvailableCredit(account: Account): number {
  if (account.type !== 'credit_card' || account.credit_limit == null) return 0
  // balance is negative when you owe money:
  //   available = credit_limit - owed
  //            = credit_limit - (-balance)
  //            = credit_limit + balance
  return Math.max(0, account.credit_limit + account.balance)
}

export function getCreditUtilizationPct(account: Account): number {
  if (account.type !== 'credit_card' || !account.credit_limit || account.credit_limit <= 0) return 0
  return Math.max(0, Math.min((getCreditCardSpending(account) / account.credit_limit) * 100, 999))
}

/**
 * The next date (today counts) a day-of-month falls on, clamped to short months. Null for an
 * unset or out-of-range day. The statement and due copy on the card payment form reads this.
 */
export function nextDayOfMonthDate(day: number | null | undefined, today: Date = new Date()): Date | null {
  if (!day || day < 1 || day > 31) return null

  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate())

  const thisMonthDate = new Date(now.getFullYear(), now.getMonth(), Math.min(day, getDaysInMonth(now.getFullYear(), now.getMonth())))
  if (thisMonthDate >= now) return thisMonthDate

  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  return new Date(
    nextMonth.getFullYear(),
    nextMonth.getMonth(),
    Math.min(day, getDaysInMonth(nextMonth.getFullYear(), nextMonth.getMonth()))
  )
}

export function daysUntilDayOfMonth(day: number | null | undefined, today: Date = new Date()): number | null {
  const next = nextDayOfMonthDate(day, today)
  if (!next) return null
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  return Math.round((next.getTime() - now.getTime()) / 86400000)
}

/** Whether a card asks for its payment: its statement isn't paid yet and is due within the reminder days, 3 unless set. */
export function paymentIsNear(account: Account, today: Date = new Date()): boolean {
  const days = daysUntilDayOfMonth(account.due_day, today)
  const left = (account.statement_balance ?? 0) - (account.statement_paid_amount ?? 0)
  return days !== null && days <= (account.payment_reminder_days ?? 3) && left > 0
}

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}
