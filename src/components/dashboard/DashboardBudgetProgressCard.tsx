import { budgetMeterTone, budgetUsage } from '@/lib/budgetUsage'
import { cycleDaysLeft, sortByUsage } from '@/lib/budgetSummary'
import { daysBetween } from '@/lib/cycleSpending'
import { cn, formatCurrency, getLocalDateString } from '@/lib/utils'
import type { Budget } from '@/types'
import { CardLink, DashboardCardHeader } from '@/components/dashboard/DashboardCardHeader'
import { Meter } from '@/components/ui/meter'

interface DashboardBudgetProgressCardProps {
  budgets: Budget[]
  monthLabel: string
  cycleStart: string
  cycleEnd: string
  className?: string
}

const DESKTOP_LIMIT = 5
const PHONE_LIMIT = 3

// The closest to its limit first, each with what is left to spend; the tick is today (LED-365).
export function DashboardBudgetProgressCard({ budgets, monthLabel, cycleStart, cycleEnd, className = '' }: DashboardBudgetProgressCardProps) {
  const today = getLocalDateString()
  const daysLeft = cycleDaysLeft(cycleStart, cycleEnd, today)
  const length = daysBetween(cycleStart, cycleEnd) + 1
  const mark = daysLeft === null ? null : ((length - daysLeft) / length) * 100
  return (
    <section className={`h-full rounded-xl border border-border bg-card p-4 md:p-6 ${className}`}>
      <DashboardCardHeader
        title="Budgets"
        subtitle={daysLeft === null ? monthLabel : `${daysLeft === 0 ? 'Last day' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}, the mark is today`}
        action={<CardLink to="/budgets">{budgets.length > 1 ? `All ${budgets.length}` : 'View'}</CardLink>}
      />
      <ul>
        {sortByUsage(budgets).slice(0, DESKTOP_LIMIT).map((budget, index) => {
          const spent = budget.spent ?? 0
          const limit = budget.effective_amount ?? budget.amount
          const { usedPct, barPct, over } = budgetUsage(spent, limit)
          const tone = budgetMeterTone(barPct, over)
          return (
            <li key={budget.id} className={cn('min-h-12', index >= PHONE_LIMIT && 'max-md:hidden')}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="truncate">{budget.name}</span>
                <span className={cn('shrink-0 text-meta text-ink-2', tone === 'over' && 'font-medium text-expense', tone === 'near' && 'font-medium text-warning')}>
                  <span className="money">{formatCurrency(Math.abs(limit - spent), budget.currency)}</span> {over ? 'over' : 'left'}
                </span>
              </div>
              <Meter value={barPct} tone={tone} mark={budget.period === 'monthly' ? mark : null} label={`${budget.name}: ${usedPct ?? 100}% used`} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
