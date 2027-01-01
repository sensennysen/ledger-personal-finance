import { normalizeLiabilityBalanceForStorage } from './loans.ts'

export interface BalanceAdjustment {
  type: 'income' | 'expense'
  amount: number
}

interface AccountBalance {
  type: string
  balance: number
}

/** The balance as the account form shows it: on a card or loan, what is owed, and 0 for one that was paid too much. */
export function formBalance({ type, balance }: AccountBalance): number {
  return type === 'credit_card' || type === 'loan' ? Math.max(0, -balance) : balance
}

/**
 * The balance an edited account should have. An amount that is still what the form opened with keeps the balance the
 * account has, so a card that was paid too much isn't set to 0 because something else was edited.
 */
export function balanceAfterEdit(account: AccountBalance, values: AccountBalance): number {
  const opened = normalizeLiabilityBalanceForStorage({ type: account.type, balance: formBalance(account) }).balance
  const edited = normalizeLiabilityBalanceForStorage(values).balance
  return edited === opened ? account.balance : edited
}

/**
 * An account edit that changes the balance is two writes: the account fields, then a
 * balance-adjustment transaction (a trigger applies it to the balance). Splitting the
 * plan out lets a failed second write be rerun without saving the account again.
 */
export function planAccountSave<T extends { balance?: number }>(
  oldBalance: number,
  values: T,
): { updatePayload: T; adjustment: BalanceAdjustment | null } {
  const newBalance = values.balance ?? oldBalance
  if (newBalance === oldBalance) return { updatePayload: { ...values }, adjustment: null }

  const updatePayload = { ...values }
  delete updatePayload.balance
  const diff = newBalance - oldBalance
  return {
    updatePayload,
    adjustment: { type: diff > 0 ? 'income' : 'expense', amount: Math.abs(diff) },
  }
}
