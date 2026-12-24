import { useMemo, useState } from 'react'
import { budgetAlert } from '@/lib/budgetUsage'
import { formatCurrency, getLocalDateString } from '@/lib/utils'
import type { Budget, Transaction } from '@/types'

export type AlertType = 'budget_warning' | 'budget_exceeded' | 'large_transaction'

export interface SpendingAlert {
  id: string
  type: AlertType
  /** The banner's sentence and the figure that goes with it (LED-365). */
  title: string
  detail: string
  budgetId?: string
  budgetName?: string
  percent?: number
}

export function useSpendingAlerts(
  budgets: Budget[],
  transactions: Transaction[],
  largeTransactionThreshold: number = 0,
  /** Days left in the cycle on screen, or null when it is not the current one. */
  daysLeft: number | null = null,
): SpendingAlert[] {
  const [referenceDate] = useState(() => new Date())

  return useMemo(() => {
    const alerts: SpendingAlert[] = []
    const timeLeft = (budget: Budget) =>
      daysLeft === null || budget.period !== 'monthly' ? '' : daysLeft === 0 ? ' on the last day' : ` for ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`

    // Budget alerts
    for (const b of budgets) {
      if (!b.is_active) continue
      const spent = b.spent ?? 0
      const effective = b.effective_amount ?? b.amount
      if (effective <= 0) continue
      const percent = spent / effective
      const alert = budgetAlert(spent, effective)
      if (alert === 'over') {
        alerts.push({
          id: `budget-exceeded-${b.id}`,
          type: 'budget_exceeded',
          title: `${b.name} is over budget`,
          detail: `${formatCurrency(spent - effective, b.currency)} more than its limit${timeLeft(b)}`,
          budgetId: b.id,
          budgetName: b.name,
          percent,
        })
      } else if (alert) {
        alerts.push({
          id: `budget-warning-${b.id}`,
          type: 'budget_warning',
          title: alert === 'reached' ? `${b.name} has reached its limit` : `${b.name} is close to its limit`,
          detail: `${formatCurrency(effective - spent, b.currency)} left${timeLeft(b)}`,
          budgetId: b.id,
          budgetName: b.name,
          percent,
        })
      }
    }

    // Large transaction alerts (last 24 hours)
    if (largeTransactionThreshold > 0) {
      const today = getLocalDateString(referenceDate)
      const yesterdayDate = new Date(referenceDate)
      yesterdayDate.setDate(yesterdayDate.getDate() - 1)
      const yesterday = getLocalDateString(yesterdayDate)
      const recent = transactions.filter(
        (t) => t.type === 'expense' && t.date >= yesterday && t.date <= today && t.amount >= largeTransactionThreshold,
      )
      for (const tx of recent) {
        alerts.push({
          id: `large-tx-${tx.id}`,
          type: 'large_transaction',
          title: `Large transaction: ${tx.description}`,
          detail: formatCurrency(tx.amount, tx.currency),
        })
      }
    }

    // Over its limit first, then the closest to it, then large transactions.
    return alerts.sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))
  }, [budgets, transactions, largeTransactionThreshold, daysLeft, referenceDate])
}
