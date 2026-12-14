import { ArrowRight, BarChart3, Repeat, TrendingDown, TrendingUp } from 'lucide-react'
import { EXPENSE, INCOME } from '@/constants/colors'
import { formatCurrency } from '@/lib/utils'
import { MINUS } from '@/lib/netSign'
import type { DashboardCashFlowForecast } from '@/hooks/useDashboardData'
import { DashboardCardHeader } from '@/components/dashboard/DashboardCardHeader'
import { SkeletonText } from '@/components/ui/skeleton'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { CategoryIcon } from '@/components/ui/category-icon'

interface DashboardCashFlowForecastCardProps {
  forecast: DashboardCashFlowForecast
  currentBalance: number
  currency: string
  isCurrentMonth: boolean
  monthLabel: string
  loading: boolean
  /** The read behind this card failed with nothing to show; never pass that off as empty. */
  unavailable?: boolean
  style?: React.CSSProperties
}

export function DashboardCashFlowForecastCard({
  forecast,
  currentBalance,
  currency,
  isCurrentMonth,
  monthLabel,
  loading,
  unavailable = false,
  style,
}: DashboardCashFlowForecastCardProps) {
  const netChange = forecast.projectedIncome - forecast.projectedExpenses

  return (
    <div className="rounded-2xl border border-border p-4 md:p-5 bg-card" style={style}>
      <DashboardCardHeader
        title="Cash flow forecast"
        subtitle={isCurrentMonth ? 'To end of cycle' : `Full cycle · ${monthLabel}`}
        icon={<BarChart3 className="w-3.5 h-3.5 text-muted-foreground" />}
      />
      {loading ? (
        <div className="space-y-4" aria-busy="true">
          <div className="flex items-center justify-between gap-2">
            {['Current', 'Projected'].map((label, index) => (
              <div key={label} className="contents">
                {index === 1 && <ArrowRight className="w-4 h-4 text-muted-foreground/40 shrink-0" />}
                <div className="flex-1 rounded-lg bg-muted/40 border border-border/40 px-3 py-2.5 text-center">
                  <p className="text-xs text-muted-foreground mb-1">{label}</p>
                  <p className="text-base"><SkeletonText className="w-20" /></p>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {['Expected income', 'Expected expenses'].map((label) => (
              <div key={label} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{label}</span>
                <SkeletonText className="w-16" />
              </div>
            ))}
            <div className="h-px bg-border/40" />
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Net change</span>
              <SkeletonText className="w-16" />
            </div>
          </div>
        </div>
      ) : unavailable ? (
        <p className="text-sm text-muted-foreground text-center py-12">Couldn't load your forecast</p>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 rounded-lg bg-muted/40 border border-border/40 px-3 py-2.5 text-center">
              <p className="text-xs text-muted-foreground mb-1">Current</p>
              <p className="money text-base font-medium">{formatCurrency(currentBalance, currency)}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground/40 shrink-0" />
            <div className="flex-1 rounded-lg bg-muted/40 border border-border/40 px-3 py-2.5 text-center">
              <p className="text-xs text-muted-foreground mb-1">Projected</p>
              <p
                className="money text-base font-medium"
                style={{ color: forecast.projectedBalance >= currentBalance ? INCOME : EXPENSE }}
              >
                {formatCurrency(forecast.projectedBalance, currency)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" style={{ color: INCOME }} />
                Expected income
              </span>
              <span className="money font-medium" style={{ color: INCOME }}>
                +{formatCurrency(forecast.projectedIncome, currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <TrendingDown className="w-3.5 h-3.5 shrink-0" style={{ color: EXPENSE }} />
                Expected expenses
              </span>
              <span className="money font-medium" style={{ color: EXPENSE }}>
                {MINUS}{formatCurrency(forecast.projectedExpenses, currency)}
              </span>
            </div>
            <div className="h-px bg-border/40" />
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Net change</span>
              <span className="money font-semibold" style={{ color: netChange >= 0 ? INCOME : EXPENSE }}>
                {netChange >= 0 ? '+' : ''}
                {formatCurrency(netChange, currency)}
              </span>
            </div>
          </div>

          <UnratedCurrencyNotice currencies={forecast.excludedCurrencies} subject="recurring items" />

          {forecast.forecastItems.length > 0 ? (
            <div className="pt-1 border-t border-border/30 space-y-1">
              <p className="text-xs text-muted-foreground mb-2">Recurring items</p>
              {forecast.forecastItems.slice(0, 4).map((item, index) => (
                <div key={index} className="flex items-center gap-2 py-1 text-xs">
                  <CategoryIcon icon={item.tx.category?.icon} fallback={<Repeat className="size-4 text-muted-foreground" />} />
                  <span className="flex-1 truncate text-muted-foreground">{item.tx.description}</span>
                  {item.occurrences > 1 && (
                    <span className="text-2xs text-muted-foreground/50 shrink-0">x{item.occurrences}</span>
                  )}
                  <span
                    className="money font-medium shrink-0"
                    style={{ color: item.tx.type === 'income' ? INCOME : EXPENSE }}
                  >
                    {item.tx.type === 'income' ? '+' : MINUS}
                    {/* An unrated item shows its own currency; it is not in the totals above (LED-310). */}
                    {item.converted === null ? formatCurrency(item.total, item.tx.currency) : formatCurrency(item.converted, currency)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground text-center pt-2">No recurring transactions found</p>
          )}
        </div>
      )}
    </div>
  )
}
