import type { LucideIcon } from 'lucide-react'
import { PieChart, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { ACCOUNT_ICONS } from '@/constants/accounts'
import { getAccountNetWorthContribution } from '@/lib/creditCards'
import { afterScheduledLabel } from '@/lib/scheduledBalances'
import { formatCurrency, formatDate } from '@/lib/utils'
import { MINUS } from '@/lib/netSign'
import type { DashboardExpenseCategoryDetail, DashboardStatsSummary } from '@/hooks/useDashboardData'
import { ACCOUNT_TYPE_LABELS, type Account, type Transaction } from '@/types'
import { DialogHeader } from '@/components/ui/dialog'
import { DetailSurface as Dialog, DetailContent as DialogContent, DetailTitle as DialogTitle } from './DashboardDetailSurface'
import { ScrollArea } from '@/components/ui/scroll-area'
import { EmptyState } from '@/components/ui/empty-state'
import { DashboardSummaryValueRow } from '@/components/dashboard/DashboardSummaryValueRow'
import { CategoryIcon, IconTile } from '@/components/ui/category-icon'
import { EntryAmount } from '@/components/ui/entry-amount'
import { Meter } from '@/components/ui/meter'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'

export type DashboardDetailView = 'balance' | 'income' | 'expenses' | 'categories' | null

interface DashboardDetailDialogsProps {
  detailView: DashboardDetailView
  setDetailView: (view: DashboardDetailView) => void
  accounts: Account[]
  monthLabel: string
  monthIncomeTx: Transaction[]
  monthExpenseTx: Transaction[]
  expenseCategoryDetails: DashboardExpenseCategoryDetail[]
  /** Currencies the category breakdown left out for having no rate (LED-224). */
  categoryExcludedCurrencies: string[]
  stats: DashboardStatsSummary
  currency: string
}

function TransactionListDialog({
  open,
  onOpenChange,
  title,
  emptyIcon,
  emptyMessage,
  totalLabel,
  totalValue,
  transactions,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  emptyIcon: LucideIcon
  emptyMessage: string
  totalLabel: string
  totalValue: number
  transactions: Transaction[]
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <p className="text-xs text-muted-foreground">
            {transactions.length} transaction{transactions.length !== 1 ? 's' : ''}
          </p>
        </DialogHeader>
        <ScrollArea className="max-h-[60vh]">
          <div className="pr-2">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex min-h-14 items-center gap-3 border-b border-border last:border-b-0">
                <CategoryIcon icon={tx.category?.icon} />
                <div className="min-w-0 flex-1">
                  <p className="truncate">{tx.description}</p>
                  <p className="truncate text-xs text-muted-foreground">{tx.category?.name ?? 'Uncategorized'}, {formatDate(tx.date)}</p>
                </div>
                <EntryAmount type={tx.type} amount={tx.amount} currency={tx.currency} />
              </div>
            ))}
            {transactions.length === 0 && (
              <EmptyState icon={emptyIcon} title={emptyMessage} bare />
            )}
          </div>
        </ScrollArea>
        {transactions.length > 0 && (
          <div className="pt-2 border-t border-border/50">
            <DashboardSummaryValueRow
              label={totalLabel}
              value={
                <span className="money total-rule text-base font-medium">
                  {formatCurrency(totalValue, transactions[0]?.currency ?? 'USD')}
                </span>
              }
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function DashboardDetailDialogs({
  detailView,
  setDetailView,
  accounts,
  monthLabel,
  monthIncomeTx,
  monthExpenseTx,
  expenseCategoryDetails,
  categoryExcludedCurrencies,
  stats,
  currency,
}: DashboardDetailDialogsProps) {
  return (
    <>
      <Dialog open={detailView === 'balance'} onOpenChange={(open) => !open && setDetailView(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Net worth</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="pr-2">
              {accounts.map((account) => {
                const contribution = getAccountNetWorthContribution(account)
                const AccountIcon = ACCOUNT_ICONS[account.type]
                return (
                  <div key={account.id} className="flex min-h-14 items-center gap-3 border-b border-border last:border-b-0">
                    <IconTile><AccountIcon /></IconTile>
                    <div className="flex-1 min-w-0">
                      <p className="truncate">{account.name}</p>
                      <p className="text-xs text-muted-foreground">{ACCOUNT_TYPE_LABELS[account.type]}</p>
                    </div>
                    <p className="money shrink-0">{formatCurrency(contribution, account.currency)}</p>
                  </div>
                )
              })}
              {accounts.length === 0 && <EmptyState icon={Wallet} title="No accounts yet" bare />}
            </div>
          </ScrollArea>
          {accounts.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border/50">
              <DashboardSummaryValueRow
                label="Assets"
                value={<span className="money text-sm font-medium">{formatCurrency(stats.totalAssets, currency)}</span>}
              />
              {stats.totalLiabilities > 0 && (
                <DashboardSummaryValueRow
                  label="Liabilities"
                  value={
                    <span className="money text-sm font-medium">
                      {MINUS}{formatCurrency(stats.totalLiabilities, currency)}
                    </span>
                  }
                />
              )}
              <DashboardSummaryValueRow
                label="Net"
                value={<span className="money total-rule text-base font-medium">{formatCurrency(stats.totalBalance, currency)}</span>}
              />
              {stats.scheduledNetWorth !== 0 && (
                <p className="text-right text-xs text-muted-foreground">{afterScheduledLabel(stats.scheduledNetWorth, currency, formatCurrency)}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <TransactionListDialog
        open={detailView === 'income'}
        onOpenChange={(open) => !open && setDetailView(null)}
        title={`Income in ${monthLabel}`}
        emptyIcon={TrendingUp}
        emptyMessage="No income this month"
        totalLabel="Total income"
        totalValue={stats.income}
        transactions={monthIncomeTx}
      />

      <TransactionListDialog
        open={detailView === 'expenses'}
        onOpenChange={(open) => !open && setDetailView(null)}
        title={`Expenses in ${monthLabel}`}
        emptyIcon={TrendingDown}
        emptyMessage="No expenses this month"
        totalLabel="Total expenses"
        totalValue={stats.expenses}
        transactions={monthExpenseTx}
      />

      <Dialog open={detailView === 'categories'} onOpenChange={(open) => !open && setDetailView(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Expenses by category</DialogTitle>
            <p className="text-xs text-muted-foreground">{monthLabel}</p>
            <UnratedCurrencyNotice currencies={categoryExcludedCurrencies} subject="expenses" />
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="pr-2">
              {expenseCategoryDetails.map((categoryBreakdown, index) => {
                return (
                  <div key={index} className="space-y-2 border-b border-border py-3 first:pt-0 last:border-b-0">
                    <div className="flex items-center gap-2">
                      <CategoryIcon icon={categoryBreakdown.icon} />
                      <span className="min-w-0 flex-1 truncate font-medium">{categoryBreakdown.name}</span>
                      <span className="money shrink-0 font-medium">{formatCurrency(categoryBreakdown.amount, currency)}</span>
                    </div>
                    <Meter value={categoryBreakdown.percentage} label={`${Math.round(categoryBreakdown.percentage)}% of spending`} />
                    <p className="text-xs text-muted-foreground">
                      {Math.round(categoryBreakdown.percentage)}% of spending, {categoryBreakdown.transactions.length} {categoryBreakdown.transactions.length === 1 ? 'entry' : 'entries'}
                    </p>
                    {categoryBreakdown.transactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between gap-2 text-meta">
                        <p className="min-w-0 flex-1 truncate text-ink-2">{tx.description}</p>
                        <EntryAmount type={tx.type} amount={tx.amount} currency={tx.currency} />
                      </div>
                    ))}
                  </div>
                )
              })}
              {expenseCategoryDetails.length === 0 && (
                <EmptyState icon={PieChart} title="No expenses this month" bare />
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </>
  )
}
