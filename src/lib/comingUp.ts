// What Home lists as coming up (LED-365): repeating entries, loan installments and card payments that are due.
// Pure: relative imports only, so `node --test` can load it.

import type { Account, LoanPaymentAllocation, LoanPurchase, Transaction } from '@/types'
import { cardAmountDue } from './accountsOverview.ts'
import { nextDayOfMonthDate } from './creditCards.ts'
import { addDays } from './cycleSpending.ts'
import { amountInCurrency, type RateTable } from './exchangeRates.ts'
import { buildUpcomingLoanBills } from './loanInstallments.ts'
import { activeRecurringRows, computeNextDueDate } from './recurringTransactions.ts'

export type UpcomingBill = {
  key: string
  source: 'recurring' | 'loan' | 'card'
  type: 'income' | 'expense'
  title: string
  amount: number
  currency: string
  /** `amount` in the base currency, or null when no rate converts it. */
  converted: number | null
  nextDue: Date
  daysUntil: number | null
  /** The loan or card this bill pays, with the amount and due date the form opens on (Pay now, LED-145). */
  payment: { accountId: string; amount: number; date: string; kind: 'loan-repayment' | 'card-payment' } | null
}

/** How far past today Coming up looks, so rent on the 1st shows on the 22nd (LED-365). */
export const COMING_UP_DAYS = 30

function createDateAtLocalMidnight(date: string) {
  return new Date(`${date}T00:00:00`)
}

/**
 * The bills and paydays of a cycle in the order of their dates. The current cycle starts at today and looks
 * COMING_UP_DAYS ahead, past its own end; any other lists what fell or falls due within it.
 */
export function buildComingUp({
  accounts,
  transactions,
  loanPurchases,
  loanAllocations,
  cycle,
  today: todayString,
  baseCurrency,
  table,
}: {
  accounts: Account[]
  transactions: Transaction[]
  loanPurchases: LoanPurchase[]
  loanAllocations: LoanPaymentAllocation[]
  cycle: { start: string; end: string }
  /** "YYYY-MM-DD", as the cycle's days are. */
  today: string
  baseCurrency: string
  table: RateTable | null
}): UpcomingBill[] {
  const isCurrent = todayString >= cycle.start && todayString <= cycle.end
  const horizon = addDays(todayString, COMING_UP_DAYS)
  const today = createDateAtLocalMidnight(todayString)
  const start = createDateAtLocalMidnight(cycle.start)
  const end = createDateAtLocalMidnight(isCurrent && horizon > cycle.end ? horizon : cycle.end)
  const floor = isCurrent ? today : start
  const daysUntil = (date: Date) => (isCurrent ? Math.round((date.getTime() - today.getTime()) / 86400000) : null)
  const toBase = (amount: number, currency: string, exchange_rate: number | null = null) =>
    amountInCurrency({ amount, currency, exchange_rate }, baseCurrency, table)

  const bills: UpcomingBill[] = []
  const loanAccountIds = new Set(accounts.filter((account) => account.type === 'loan').map((account) => account.id))
  for (const tx of activeRecurringRows(transactions)) {
    // A repeating repayment is the loan's own bill below.
    if (tx.type === 'transfer' || (tx.type === 'expense' && loanAccountIds.has(tx.to_account_id ?? ''))) continue
    const nextDue = computeNextDueDate(tx.date, tx.recurrence_interval, floor)
    if (nextDue > end || nextDue < start) continue
    if (tx.recurrence_end_date && nextDue > createDateAtLocalMidnight(tx.recurrence_end_date)) continue
    bills.push({
      key: tx.id,
      source: 'recurring',
      type: tx.type,
      title: tx.description,
      amount: tx.amount,
      currency: tx.currency,
      converted: toBase(tx.amount, tx.currency, tx.exchange_rate ?? null),
      nextDue,
      daysUntil: daysUntil(nextDue),
      payment: null,
    })
  }
  for (const loan of buildUpcomingLoanBills(accounts, loanPurchases, loanAllocations, start, end, isCurrent, today)) {
    bills.push({
      key: loan.key,
      source: 'loan',
      type: 'expense',
      title: loan.title,
      amount: loan.amount,
      currency: loan.currency,
      converted: toBase(loan.amount, loan.currency),
      nextDue: loan.nextDue,
      daysUntil: loan.daysUntil,
      payment: loan.payment && { ...loan.payment, kind: 'loan-repayment' },
    })
  }
  if (isCurrent) {
    for (const card of accounts) {
      const nextDue = card.type === 'credit_card' ? nextDayOfMonthDate(card.due_day, today) : null
      if (!nextDue || nextDue > end) continue
      const amount = cardAmountDue(card)
      if (amount <= 0) continue
      bills.push({
        key: `card:${card.id}`,
        source: 'card',
        type: 'expense',
        title: `${card.name} payment`,
        amount,
        currency: card.currency,
        converted: toBase(amount, card.currency),
        nextDue,
        daysUntil: daysUntil(nextDue),
        payment: { accountId: card.id, amount, date: todayString, kind: 'card-payment' },
      })
    }
  }

  // A payday comes before the bills due the same day.
  return bills.sort((left, right) =>
    left.nextDue.getTime() - right.nextDue.getTime() || Number(right.type === 'income') - Number(left.type === 'income'))
}
