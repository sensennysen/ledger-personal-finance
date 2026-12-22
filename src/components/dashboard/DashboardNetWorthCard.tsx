import type { ReactNode } from 'react'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { afterScheduledLabel } from '@/lib/scheduledBalances'
import { signPrefix } from '@/lib/netSign'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import type { DashboardCashFlowForecast, DashboardStatsSummary } from '@/hooks/useDashboardData'
import type { DashboardDetailView } from '@/components/dashboard/DashboardDetailDialogs'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'

// A figure whose source failed to load: unknown, not zero (LED-350).
const UNREAD = '—'

interface DashboardNetWorthCardProps {
  stats: DashboardStatsSummary
  /** How this cycle moved net worth, in words; null when a read failed. */
  change: string | null
  forecast: DashboardCashFlowForecast
  isCurrentMonth: boolean
  cycleEnd: string
  currency: string
  loading: boolean
  accountsUnread: boolean
  txUnread: boolean
  onOpen: (view: DashboardDetailView) => void
  className?: string
  style?: React.CSSProperties
}

const ROW = 'flex min-h-10 w-full items-center justify-between gap-3 rounded-sm text-left hover:bg-background focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring'

/** What the projection adds: the one entry still due, or how many there are. */
function projectionNote(forecast: DashboardCashFlowForecast, currency: string): string {
  const items = forecast.forecastItems
  if (items.length === 0) return 'Nothing repeating is left this cycle'
  const net = forecast.projectedIncome - forecast.projectedExpenses
  const sum = `${signPrefix(net)}${formatCurrency(Math.abs(net), currency)}`
  return items.length === 1 && items[0].occurrences === 1
    ? `After ${items[0].tx.description}, ${sum}`
    : `After ${items.length} repeating entries, ${sum}`
}

export function DashboardNetWorthCard({
  stats,
  change,
  forecast,
  isCurrentMonth,
  cycleEnd,
  currency,
  loading,
  accountsUnread,
  txUnread,
  onOpen,
  className = '',
  style,
}: DashboardNetWorthCardProps) {
  const scheduled = afterScheduledLabel(stats.scheduledNetWorth, currency, formatCurrency)
  const row = (label: string, value: ReactNode, view: DashboardDetailView, note?: string) => (
    <li className="border-b border-border last:border-input">
      <button type="button" className={ROW} onClick={() => onOpen(view)}>
        <span className="text-ink-2">{label}{note && <span className="block text-xs text-muted-foreground">{note}</span>}</span>
        <span className="money">{loading ? <SkeletonText className="w-20" /> : txUnread ? UNREAD : value}</span>
      </button>
    </li>
  )
  const scheduledNote = (amount: number) => (!loading && amount > 0 ? `${formatCurrency(amount, currency)} more scheduled` : undefined)
  return (
    <section className={`flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 md:p-6 ${className}`} style={style}>
      <button type="button" onClick={() => onOpen('balance')} className="rounded-sm text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring">
        <h2 className="text-meta font-normal text-muted-foreground">Net worth</h2>
        {loading ? (
          <Skeleton className="mt-2 mb-3 h-7 w-44" />
        ) : (
          <span className={cn('money money-display mt-1 inline-block text-figure leading-8 font-medium', accountsUnread ? 'text-muted-foreground' : 'total-rule')}>
            {accountsUnread ? UNREAD : formatCurrency(stats.totalBalance, currency)}
          </span>
        )}
        <span className="mt-2 block text-meta text-ink-2">
          {loading ? <SkeletonText className="w-28" /> : accountsUnread ? "Couldn't load your accounts" : change ?? 'Assets minus liabilities'}
        </span>
        {!loading && scheduled && <span className="block text-meta text-muted-foreground">{scheduled}</span>}
      </button>
      {!loading && stats.excludedCurrencies.length > 0 && <div className="mt-2"><UnratedCurrencyNotice currencies={stats.excludedCurrencies} subject="balances" /></div>}
      <ul className="mt-4 border-t border-border">
        {row('Income', <span className="text-income">{formatCurrency(stats.income, currency)}</span>, 'income', scheduledNote(stats.upcomingIncome))}
        {row('Expenses', formatCurrency(stats.expenses, currency), 'expenses', scheduledNote(stats.upcomingExpenses))}
        <li className="flex min-h-10 items-center justify-between gap-3 border-b border-input">
          <span className="text-ink-2">Net this cycle</span>
          <span className="money">{loading ? <SkeletonText className="w-20" /> : txUnread ? UNREAD : formatCurrency(stats.net, currency)}</span>
        </li>
      </ul>
      {!loading && stats.excludedFlowCurrencies.length > 0 && <div className="mt-2"><UnratedCurrencyNotice currencies={stats.excludedFlowCurrencies} subject="income and expenses" /></div>}
      {isCurrentMonth && !accountsUnread && !txUnread && (
        <div className="mt-4">
          <p className="text-meta text-muted-foreground">Projected for {formatDate(cycleEnd)}</p>
          <p className="money mt-1 text-xl font-medium">{loading ? <SkeletonText className="w-32" /> : formatCurrency(forecast.projectedBalance, currency)}</p>
          {!loading && <p className="mt-1 text-meta text-ink-2">{projectionNote(forecast, currency)}</p>}
          {!loading && <UnratedCurrencyNotice currencies={forecast.excludedCurrencies} subject="the projection" />}
        </div>
      )}
    </section>
  )
}
