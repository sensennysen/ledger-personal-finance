import { Meter } from '@/components/ui/meter'
import type { BudgetSummary } from '@/lib/budgetSummary'
import { budgetMeterTone, budgetUsage } from '@/lib/budgetUsage'
import { cn, formatCurrency } from '@/lib/utils'

/** What is left to spend this cycle, against how much of the cycle is gone (LED-369). */
export function BudgetSummaryCard({
  summary,
  currency,
  daysLeft,
  mark,
}: {
  summary: BudgetSummary
  currency: string
  /** Null, as is `mark`, when the cycle on screen is not the current one. */
  daysLeft: number | null
  mark: number | null
}) {
  const { usedPct, barPct, over } = budgetUsage(summary.spent, summary.budgeted)
  const left = daysLeft === null ? null : daysLeft === 0 ? 'last day' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`
  const used = usedPct === null ? '' : `, ${usedPct}%`
  return (
    <section
      aria-label="Budget summary"
      className="grid gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-[1fr_2fr] md:items-center md:gap-6 md:p-6"
    >
      <div>
        <p className="text-meta text-muted-foreground">{over ? 'Over budget' : 'Left to spend'}</p>
        <p className={cn('money money-display mt-1 text-figure-lg font-medium', over && 'text-expense')}>
          {formatCurrency(Math.abs(summary.remaining), currency)}
        </p>
        {summary.overCount > 0 && !over && <p className="mt-1 text-meta font-medium text-expense">{summary.overNames.join(', ')} over the limit</p>}
      </div>
      <div>
        <div className="mb-2 hidden justify-between gap-3 text-meta text-ink-2 md:flex">
          <span>
            <span className="money">{formatCurrency(summary.spent, currency)}</span> spent{used}
            {summary.scheduled > 0 && <>, <span className="money">{formatCurrency(summary.scheduled, currency)}</span> more scheduled</>}
          </span>
          <span><span className="money">{formatCurrency(summary.budgeted, currency)}</span> budgeted</span>
        </div>
        <Meter
          className="h-3"
          value={barPct}
          mark={mark}
          tone={budgetMeterTone(barPct, over)}
          label={`${usedPct ?? 100}% spent${mark === null ? '' : `, ${Math.round(mark)}% of the cycle gone`}`}
        />
        <div className="mt-2 flex justify-between gap-3 text-meta text-muted-foreground md:hidden">
          <span><span className="money">{formatCurrency(summary.spent, currency)}</span> spent</span>
          {left && <span>{left[0].toUpperCase() + left.slice(1)}</span>}
        </div>
        {/* Under its mark, held inside the bar at both ends. */}
        {left && mark !== null && (
          <p className="mt-2 hidden text-meta text-muted-foreground md:flex">
            <span aria-hidden style={{ flexGrow: Math.max(0, mark - 8) }} />
            <span className="whitespace-nowrap">Today, {left}</span>
            <span aria-hidden style={{ flexGrow: Math.max(0, 92 - mark) }} />
          </p>
        )}
      </div>
    </section>
  )
}
