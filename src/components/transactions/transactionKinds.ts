import type { AccountType, TransactionType } from '@/types'

export type TransactionKind = TransactionType | 'loan-repayment' | 'card-payment'

export const TRANSACTION_KIND_LABELS: Record<TransactionKind, string> = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
  'loan-repayment': 'Loan repayment',
  'card-payment': 'Card payment',
}

export const TRANSACTION_KIND_DIALOG_TITLES: Record<TransactionKind, string> = {
  expense: 'New transaction',
  income: 'New transaction',
  transfer: 'New transaction',
  'loan-repayment': 'Record loan repayment',
  'card-payment': 'Record card payment',
}

// An expense with a target account is a payment against a liability; the target's
// account type says which. Unknown type (account missing or not loaded) keeps the
// historical 'loan-repayment' reading.
export function inferTransactionKind(
  type: TransactionType | undefined,
  toAccountId?: string | null,
  toAccountType?: AccountType | null
): TransactionKind {
  if (type === 'expense' && toAccountId) {
    return toAccountType === 'credit_card' ? 'card-payment' : 'loan-repayment'
  }
  return type ?? 'expense'
}

// The entry dialog: its title and foot stay put while the fields scroll, so Save is always in reach.
// Phones give it the whole screen.
export const ENTRY_DIALOG_CLASS =
  'flex flex-col gap-0 overflow-hidden p-0 sm:p-0 sm:[&>[data-slot=dialog-close]]:top-3.5 max-w-120 max-h-[calc(var(--vv-height,100dvh)-2rem)] max-md:h-[var(--vv-height,100dvh)] max-md:max-h-none max-md:w-screen max-md:max-w-none max-md:rounded-none max-md:pt-[env(safe-area-inset-top)] max-md:ring-0'
