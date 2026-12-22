import { useMemo } from 'react'
import { useAccounts } from '@/hooks/useAccounts'
import { useLoanPurchases } from '@/hooks/useLoanPurchases'
import { useAuth } from '@/contexts/AuthContext'
import { buildAccountsOverview } from '@/lib/accountsOverview'
import { kindMenuItems, type KindMenuItem } from '@/lib/kindMenu'
import { formatCurrency, formatDate } from '@/lib/utils'

interface UseKindMenuItemsOptions {
  showLoanRepayment?: boolean
  showCardPayment?: boolean
  /** Whether the menu is on screen: a loan's next due date is only read then. */
  open?: boolean
}

/** The kind menu's items with live descriptions: what is owed, and what is due when that is known. */
export function useKindMenuItems({ showLoanRepayment = true, showCardPayment = true, open = false }: UseKindMenuItemsOptions = {}): KindMenuItem[] {
  const { accounts } = useAccounts()
  const { profile } = useAuth()
  const { purchases, allocations } = useLoanPurchases(undefined, open && showLoanRepayment && accounts.some((account) => account.type === 'loan'))
  const currency = profile?.default_currency ?? 'USD'
  return useMemo(() => {
    const next = new Map(
      buildAccountsOverview(accounts, currency, { purchases, allocations }).liabilities.map((row) => [row.account.id, row.nextPayment]),
    )
    return kindMenuItems(accounts, {
      baseCurrency: currency,
      showLoanRepayment,
      showCardPayment,
      formatMoney: (amount) => formatCurrency(amount, currency),
      nextPayment: (id) => {
        const payment = next.get(id)
        return payment ? { amount: payment.amount, due: `${payment.days < 0 ? 'overdue since' : 'due'} ${formatDate(payment.date)}` } : null
      },
    })
  }, [accounts, allocations, currency, purchases, showCardPayment, showLoanRepayment])
}
