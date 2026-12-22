import type { DashboardExpenseCategoryBreakdown } from '@/hooks/useDashboardData'
import { formatCurrency } from '@/lib/utils'
import { CardLink, DashboardCardHeader } from '@/components/dashboard/DashboardCardHeader'
import { CategoryIcon } from '@/components/ui/category-icon'
import { Meter } from '@/components/ui/meter'
import { SkeletonText } from '@/components/ui/skeleton'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'

interface DashboardCategoryCardProps {
  expensesByCategory: DashboardExpenseCategoryBreakdown[]
  /** Currencies left out of the breakdown for having no rate (LED-224). */
  excludedCurrencies: string[]
  monthLabel: string
  currency: string
  loading: boolean
  /** The read behind this card failed with nothing to show; never pass that off as empty. */
  unavailable?: boolean
  onShowAll: () => void
  className?: string
  style?: React.CSSProperties
}

const DESKTOP_LIMIT = 8
const PHONE_LIMIT = 6

// Bars against the largest category, so the order and the gaps read at a glance (LED-365).
export function DashboardCategoryCard({
  expensesByCategory,
  excludedCurrencies,
  monthLabel,
  currency,
  loading,
  unavailable = false,
  onShowAll,
  className = '',
  style,
}: DashboardCategoryCardProps) {
  const largest = expensesByCategory[0]?.amount ?? 0
  const total = expensesByCategory.reduce((sum, row) => sum + row.amount, 0)
  return (
    <section className={`min-w-0 rounded-xl border border-border bg-card p-4 md:p-6 ${className}`} style={style}>
      <DashboardCardHeader title="Spending by category" action={<CardLink to="/reports">Reports</CardLink>} />
      {!loading && excludedCurrencies.length > 0 && (
        <div className="mb-3"><UnratedCurrencyNotice currencies={excludedCurrencies} subject="expenses" /></div>
      )}
      {loading ? (
        <ul aria-busy="true">
          {[...Array(6)].map((_, index) => (
            <li key={index} className="flex h-10 items-center justify-between"><SkeletonText className="w-32" /><SkeletonText className="w-20" /></li>
          ))}
        </ul>
      ) : unavailable ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Couldn't load your expenses</p>
      ) : expensesByCategory.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No expenses in {monthLabel}</p>
      ) : (
        <>
          <ul>
            {expensesByCategory.slice(0, DESKTOP_LIMIT).map((row, index) => (
              <li key={row.name} className={`flex h-10 items-center gap-3 ${index >= PHONE_LIMIT ? 'max-md:hidden' : ''}`}>
                <CategoryIcon icon={row.icon} />
                <span className="min-w-0 flex-[1.4] truncate">{row.name}</span>
                <span className="min-w-0 flex-1">
                  <Meter value={largest > 0 ? (row.amount / largest) * 100 : 0} label={`${row.name}: ${total > 0 ? Math.round((row.amount / total) * 100) : 0}% of spending`} />
                </span>
                <span className="money min-w-24 text-right">{formatCurrency(row.amount, currency)}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onShowAll}
            className="mt-2 min-h-11 rounded-sm text-meta font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring md:min-h-7"
          >
            Show the entries
          </button>
        </>
      )}
    </section>
  )
}
