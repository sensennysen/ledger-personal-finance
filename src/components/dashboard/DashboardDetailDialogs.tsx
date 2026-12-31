import { PieChart, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { AccountTile } from '@/components/accounts/AccountTile'
import { getAccountNetWorthContribution } from '@/lib/creditCards'
import { countedEnd } from '@/lib/countsYet'
import type { DashboardComparisons } from '@/lib/dashboardComparison'
import { formatDateRange } from '@/lib/entryDate'
import { afterScheduledLabel } from '@/lib/scheduledBalances'
import { formatCurrency, getLocalDateString } from '@/lib/utils'
import { MINUS } from '@/lib/netSign'
import type { DashboardExpenseCategoryDetail, DashboardStatsSummary } from '@/hooks/useDashboardData'
import { ACCOUNT_TYPE_LABELS, type Account, type Transaction } from '@/types'
import { DashboardDetailPanel } from '@/components/dashboard/DashboardDetailPanel'
import { EntryTable } from '@/components/transactions/EntryTable'
import { EmptyState } from '@/components/ui/empty-state'
import { CategoryIcon } from '@/components/ui/category-icon'
import { EntryAmount } from '@/components/ui/entry-amount'
import { Meter } from '@/components/ui/meter'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'

export type DashboardDetailView = 'balance' | 'income' | 'expenses' | 'categories' | null

interface DashboardDetailDialogsProps {
  detailView: DashboardDetailView
  setDetailView: (view: DashboardDetailView) => void
  accounts: Account[]
  cycle: { start: string; end: string }
  monthIncomeTx: Transaction[]
  monthExpenseTx: Transaction[]
  expenseCategoryDetails: DashboardExpenseCategoryDetail[]
  /** Currencies the category breakdown left out for having no rate (LED-224). */
  categoryExcludedCurrencies: string[]
  stats: DashboardStatsSummary
  comparisons: DashboardComparisons
  currency: string
}

export function DashboardDetailDialogs({
  detailView,
  setDetailView,
  accounts,
  cycle,
  monthIncomeTx,
  monthExpenseTx,
  expenseCategoryDetails,
  categoryExcludedCurrencies,
  stats,
  comparisons,
  currency,
}: DashboardDetailDialogsProps) {
  const close = () => setDetailView(null)
  const today = getLocalDateString()
  // A cycle that is still ahead has nothing that counts yet, so it goes by all of its days.
  const range = formatDateRange(cycle.start, cycle.start > today ? cycle.end : countedEnd(cycle.end, today))
  const entries = (list: Transaction[]) => `${range}, ${list.length} ${list.length === 1 ? 'transaction' : 'transactions'}`
  return (
    <>
      <DashboardDetailPanel
        open={detailView === 'balance'}
        onClose={close}
        title="Net worth"
        meta="Assets minus liabilities"
        figure={formatCurrency(stats.totalBalance, currency)}
        note={stats.scheduledNetWorth !== 0 ? afterScheduledLabel(stats.scheduledNetWorth, currency, formatCurrency) : undefined}
      >
        <dl className="mx-4 mb-4 space-y-2 md:mx-6">
          <div className="flex justify-between gap-4"><dt className="text-ink-2">Assets</dt><dd className="money">{formatCurrency(stats.totalAssets, currency)}</dd></div>
          {stats.totalLiabilities > 0 && (
            <div className="flex justify-between gap-4"><dt className="text-ink-2">Liabilities</dt><dd className="money">{MINUS}{formatCurrency(stats.totalLiabilities, currency)}</dd></div>
          )}
        </dl>
        <ul className="border-t border-border px-4 md:px-6">
          {accounts.map((account) => {
            return (
              <li key={account.id} className="flex min-h-14 items-center gap-3 border-b border-border last:border-b-0">
                <AccountTile account={account} />
                <div className="min-w-0 flex-1">
                  <p className="truncate">{account.name}</p>
                  <p className="text-meta text-muted-foreground">{ACCOUNT_TYPE_LABELS[account.type]}</p>
                </div>
                <p className="money shrink-0">{formatCurrency(getAccountNetWorthContribution(account), account.currency)}</p>
              </li>
            )
          })}
        </ul>
        {accounts.length === 0 && <EmptyState icon={Wallet} title="No accounts yet" bare />}
      </DashboardDetailPanel>

      <DashboardDetailPanel
        open={detailView === 'income'}
        onClose={close}
        title="Income"
        meta={entries(monthIncomeTx)}
        figure={formatCurrency(stats.income, currency)}
        note={comparisons.income.text}
      >
        {monthIncomeTx.length > 0
          ? <EntryTable label="Income" entries={monthIncomeTx} narrow density="compact" />
          : <EmptyState icon={TrendingUp} title="No income this month" bare />}
      </DashboardDetailPanel>

      <DashboardDetailPanel
        open={detailView === 'expenses'}
        onClose={close}
        title="Expenses"
        meta={entries(monthExpenseTx)}
        figure={formatCurrency(stats.expenses, currency)}
        note={comparisons.expenses.text}
      >
        {monthExpenseTx.length > 0
          ? <EntryTable label="Expenses" entries={monthExpenseTx} narrow density="compact" />
          : <EmptyState icon={TrendingDown} title="No expenses this month" bare />}
      </DashboardDetailPanel>

      <DashboardDetailPanel
        open={detailView === 'categories'}
        onClose={close}
        title="Expenses by category"
        meta={<>{range}<UnratedCurrencyNotice currencies={categoryExcludedCurrencies} subject="expenses" /></>}
        figure={formatCurrency(stats.expenses, currency)}
      >
        <ul className="border-t border-border px-4 md:px-6">
          {expenseCategoryDetails.map((category) => (
            <li key={category.categoryId ?? category.name} className="space-y-2 border-b border-border py-4 last:border-b-0">
              <div className="flex items-center gap-2">
                <CategoryIcon icon={category.icon} />
                <span className="min-w-0 flex-1 truncate font-medium">{category.name}</span>
                <span className="money shrink-0">{formatCurrency(category.amount, currency)}</span>
              </div>
              <Meter value={category.percentage} label={`${Math.round(category.percentage)}% of spending`} />
              <p className="text-meta text-muted-foreground">
                {Math.round(category.percentage)}% of spending, {category.transactions.length} {category.transactions.length === 1 ? 'entry' : 'entries'}
              </p>
              {category.transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-2 text-meta">
                  <p className="min-w-0 flex-1 truncate text-ink-2">{tx.description}</p>
                  <EntryAmount type={tx.type} amount={tx.amount} currency={tx.currency} />
                </div>
              ))}
            </li>
          ))}
        </ul>
        {expenseCategoryDetails.length === 0 && <EmptyState icon={PieChart} title="No expenses this month" bare />}
      </DashboardDetailPanel>
    </>
  )
}
