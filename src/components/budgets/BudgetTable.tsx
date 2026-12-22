import { MoreHorizontal, Pencil, ReceiptText, Trash2 } from 'lucide-react'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { Button } from '@/components/ui/button'
import { CategoryIcon, IconTile } from '@/components/ui/category-icon'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Meter } from '@/components/ui/meter'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { canRollover } from '@/lib/budgetRollover'
import type { BudgetSummary } from '@/lib/budgetSummary'
import { budgetMeterTone, budgetUsage } from '@/lib/budgetUsage'
import { spendWindowLabel } from '@/lib/overspending'
import { cn, formatCurrency } from '@/lib/utils'
import type { Budget } from '@/types'

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`

/** What the limit or the spending needs explained: another period, one subcategory, a balance carried in. */
function budgetNotes(budget: Budget, periodLabel: string): string {
  const rollover = budget.rollover_enabled && canRollover(budget.period) ? budget.rollover_amount ?? 0 : 0
  return [
    budget.period !== 'monthly' && [periodLabel, spendWindowLabel(budget.period)].filter(Boolean).join(', '),
    budget.subcategory?.name !== budget.name && budget.subcategory?.name,
    rollover > 0 && `includes ${formatCurrency(rollover, budget.currency)} rollover`,
    rollover < 0 && `${formatCurrency(-rollover, budget.currency)} less after last cycle`,
    (budget.scheduled ?? 0) > 0 && `${formatCurrency(budget.scheduled ?? 0, budget.currency)} scheduled`,
  ].filter(Boolean).join(', ')
}

function rowOf(budget: Budget) {
  const spent = budget.spent ?? 0
  const limit = budget.effective_amount ?? budget.amount
  const { usedPct, barPct, over } = budgetUsage(spent, limit)
  const tone = budgetMeterTone(barPct, over)
  return {
    spent, limit, usedPct, barPct, over, tone,
    left: `${formatCurrency(Math.abs(limit - spent), budget.currency)}`,
    ink: tone === 'over' ? 'font-medium text-expense' : tone === 'near' ? 'font-medium text-warning' : '',
  }
}

const OPEN = 'text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset'

/** This cycle's budgets, most used first: a table from md, a list on phones (LED-139, LED-369). */
export function BudgetTable({
  budgets,
  summary,
  currency,
  periodLabel,
  markFor,
  onSelect,
  onEdit,
  onDelete,
}: {
  budgets: Budget[]
  summary: BudgetSummary
  /** The currency of the totals. */
  currency: string
  periodLabel: (period: Budget['period']) => string
  /** Where today falls in a budget's own period, or null outside it. */
  markFor: (budget: Budget) => number | null
  onSelect: (budget: Budget) => void
  onEdit: (budget: Budget) => void
  onDelete: (budget: Budget) => void
}) {
  const omitted = [
    summary.otherCurrency > 0 && `${plural(summary.otherCurrency, 'budget')} in another currency`,
    summary.otherPeriod > 0 && `${plural(summary.otherPeriod, 'budget')} on another period`,
    summary.otherType > 0 && `${plural(summary.otherType, 'income budget')}`,
  ].filter(Boolean).join(', ')
  const marked = budgets.some((budget) => markFor(budget) !== null)

  return (
    <section aria-labelledby="budgets-heading" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-baseline justify-between gap-3 px-6 pt-6 pb-3 max-md:sr-only">
        <h2 id="budgets-heading" className="text-title font-medium">This cycle</h2>
        {marked && <span className="text-meta text-muted-foreground">The mark on each bar is today</span>}
      </div>

      <ul aria-labelledby="budgets-heading" className="px-4 md:hidden">
        {budgets.map((budget) => {
          const row = rowOf(budget)
          const notes = budgetNotes(budget, periodLabel(budget.period))
          return (
            <li key={budget.id} className="relative flex items-center gap-3 border-t border-border py-3 first:border-t-0">
              <IconTile className="size-9"><CategoryIcon icon={budget.category?.icon} /></IconTile>
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <button type="button" onClick={() => onSelect(budget)} className={cn('truncate', OPEN)}>{budget.name}</button>
                  <span className={cn('shrink-0', row.ink)}><span className="money">{row.left}</span> {row.over ? 'over' : 'left'}</span>
                </div>
                <Meter value={row.barPct} tone={row.tone} mark={markFor(budget)} label={`${row.usedPct ?? 100}% used`} />
                <p className="mt-2 text-meta text-ink-2">
                  <span className="money">{formatCurrency(row.spent, budget.currency)}</span> of <span className="money">{formatCurrency(row.limit, budget.currency)}</span>
                </p>
                {notes && <p className="text-xs text-muted-foreground">{notes[0].toUpperCase() + notes.slice(1)}</p>}
                <UnratedCurrencyNotice currencies={budget.unrated_currencies ?? []} />
              </div>
            </li>
          )
        })}
      </ul>

      <div className="max-md:hidden">
        <Table aria-label="Budgets this cycle, most used first" className="table-fixed [&_tbody_td]:h-13">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[28%]">Budget</TableHead>
              <TableHead>Used</TableHead>
              <TableHead className="w-[14%] text-right">Spent</TableHead>
              <TableHead className="w-[14%] text-right">Limit</TableHead>
              <TableHead className="w-[13%] text-right">Left</TableHead>
              <TableHead className="w-18"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {budgets.map((budget) => {
              const row = rowOf(budget)
              const notes = budgetNotes(budget, periodLabel(budget.period))
              return (
                <TableRow key={budget.id} className="relative">
                  <TableCell>
                    <span className="flex min-w-0 items-center gap-3">
                      <IconTile><CategoryIcon icon={budget.category?.icon} /></IconTile>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-baseline gap-x-3">
                          <button type="button" onClick={() => onSelect(budget)} className={cn('max-w-full truncate font-medium', OPEN)}>{budget.name}</button>
                          {notes && <span className="text-meta text-muted-foreground">{notes}</span>}
                        </span>
                        <UnratedCurrencyNotice currencies={budget.unrated_currencies ?? []} />
                      </span>
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-3 pr-4">
                      <Meter className="flex-1" value={row.barPct} tone={row.tone} mark={markFor(budget)} label={`${budget.name}: ${row.usedPct ?? 100}% used`} />
                      <span aria-hidden className={cn('money w-11 shrink-0 text-right text-meta text-ink-2', row.ink)}>{row.usedPct === null ? 'Over' : `${row.usedPct}%`}</span>
                    </span>
                  </TableCell>
                  <TableCell className="money text-right">{formatCurrency(row.spent, budget.currency)}</TableCell>
                  <TableCell className="money text-right text-ink-2">{formatCurrency(row.limit, budget.currency)}</TableCell>
                  <TableCell className={cn('text-right font-medium whitespace-nowrap', row.ink)}>
                    <span className="money">{row.left}</span>{row.over && ' over'}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`More for ${budget.name}`} />}>
                        <MoreHorizontal />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onClick={() => onEdit(budget)}><Pencil />Edit budget</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onSelect(budget)}><ReceiptText />Transactions</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onClick={() => onDelete(budget)}><Trash2 />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
          {summary.counted > 1 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={2}>Total{omitted && <span className="ml-3 text-meta font-normal text-muted-foreground">without {omitted}</span>}</TableCell>
                <TableCell className="money text-right">{formatCurrency(summary.spent, currency)}</TableCell>
                <TableCell className="money text-right">{formatCurrency(summary.budgeted, currency)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <span className={cn('money total-rule inline-block', summary.remaining < 0 && 'text-expense')}>{formatCurrency(Math.abs(summary.remaining), currency)}</span>
                  {summary.remaining < 0 && <span className="text-expense"> over</span>}
                </TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
      {omitted && <p className="border-t border-border px-4 py-3 text-meta text-muted-foreground md:hidden">The total leaves out {omitted}</p>}
    </section>
  )
}
