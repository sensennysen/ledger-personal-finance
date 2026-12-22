import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { CardHeading } from '@/components/ui/card-heading'
import { CategoryIcon, IconTile } from '@/components/ui/category-icon'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import type { OverspendingReport } from '@/hooks/useOverspendingReport'
import { formatDateRange } from '@/lib/entryDate'
import { deficitSettingLabel, overspendingWindow, shiftMonthKey, streakLabel } from '@/lib/overspending'
import { formatCurrency } from '@/lib/utils'
import type { Category } from '@/types'

/**
 * The record of what went over budget (D1b), under either deficit setting. Reports draws it only when
 * something did (LED-371); the Over budget figure says "None" otherwise.
 */
export function OverspendingCard({ categories, month, report }: {
  categories: Category[]
  /** Selected cycle as "YYYY-MM". */
  month: string
  /** From useOverspendingReport, which Reports calls once for this card and its figure. */
  report: OverspendingReport
}) {
  const { range, result, converted, currency, behaviour } = report
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
  const nextMonth = new Date(`${shiftMonthKey(month, 1)}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long' })
  return (
    <section className="rounded-xl border border-border bg-card p-4 md:p-6">
      <CardHeading title="Over budget" className="mb-1"><span className="text-meta text-muted-foreground">{formatDateRange(range.start, range.end)}</span></CardHeading>
      <UnratedCurrencyNotice currencies={converted.excludedCurrencies} subject="overspending" />
      <ul>
        {result.rows.map((row) => {
          const category = categoryById.get(row.categoryId)
          // Only a monthly row has a cycle streak; any other names its window instead (LED-244, LED-271, LED-284)
          const spendWindow = overspendingWindow(row.period, row.window)
          return (
            <li key={row.budgetId} className="flex min-h-15 items-center gap-3 border-t border-border first:border-t-0">
              <IconTile><CategoryIcon icon={category?.icon} /></IconTile>
              <span className="min-w-0 flex-1">
                <span className="block truncate">
                  {category?.name ?? 'Uncategorized'}
                  {row.subcategoryName && <span className="text-muted-foreground"> · {row.subcategoryName}</span>}
                </span>
                <span className="block text-meta text-muted-foreground">
                  <span className="money">{formatCurrency(row.spent, row.currency)}</span> of <span className="money">{formatCurrency(row.limit, row.currency)}</span>{spendWindow ? `, ${spendWindow.inline}` : row.streak > 1 ? `, ${streakLabel(row.streak)}` : ''}
                </span>
              </span>
              <span className="text-expense">over by <span className="money">{formatCurrency(row.over, row.currency)}</span></span>
            </li>
          )
        })}
      </ul>
      <p className="flex items-center justify-between border-t border-input pt-3 font-medium">Total over <span className="money total-rule">{formatCurrency(converted.over, currency)}</span></p>
      <p className="mt-3 text-meta text-muted-foreground">
        {converted.uncarried > 0 && <><span className="money">{formatCurrency(converted.uncarried, currency)}</span> does not carry into {nextMonth}. </>}
        Your setting is {deficitSettingLabel(behaviour)}, so {behaviour === 'reset' ? `${nextMonth} opens at the full budget` : `an overspend lowers the budget for ${nextMonth}`}.{' '}
        <Link to="/settings#budgets" className="font-medium text-primary hover:underline">Change in Settings</Link>
      </p>
    </section>
  )
}
