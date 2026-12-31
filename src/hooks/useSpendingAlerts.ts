import { useMemo, useState } from 'react'
import { spendingAlerts, type SpendingAlert } from '@/lib/spendingAlerts'
import { getLocalDateString } from '@/lib/utils'
import type { Budget, Transaction } from '@/types'

export function useSpendingAlerts(
  budgets: Budget[],
  transactions: Transaction[],
  largeTransactionThreshold: number = 0,
  /** Days left in the cycle on screen, or null when it is not the current one. */
  daysLeft: number | null = null,
): SpendingAlert[] {
  const [today] = useState(() => getLocalDateString())

  return useMemo(
    () => spendingAlerts(budgets, transactions, largeTransactionThreshold, daysLeft, today),
    [budgets, transactions, largeTransactionThreshold, daysLeft, today],
  )
}
