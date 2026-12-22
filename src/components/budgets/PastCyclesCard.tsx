import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { pastCycles } from '@/lib/budgetSummary'
import { canRollover } from '@/lib/budgetRollover'
import { cn, formatCurrency } from '@/lib/utils'
import type { Budget } from '@/types'

const monthLabel = (start: string, year = false) =>
  new Date(start + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', ...(year && { year: 'numeric' }) })

function Left({ left, currency }: { left: number; currency: string }) {
  return left < 0
    ? <span className="font-medium text-expense">over by <span className="money">{formatCurrency(-left, currency)}</span></span>
    : <span className="text-muted-foreground"><span className="money">{formatCurrency(left, currency)}</span> left</span>
}

/** The last three closed cycles of every monthly budget in one table (LED-369); a budget's own dialog has six. */
export function PastCyclesCard({ budgets }: { budgets: Budget[] }) {
  const { starts, rows, totals } = pastCycles(budgets)
  return (
    <section aria-labelledby="past-cycles-heading" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 pb-1 md:px-6 md:pt-6 md:pb-3">
        <h2 id="past-cycles-heading" className="text-title font-medium">Past cycles</h2>
        {starts.length > 0 && <span className="text-meta text-muted-foreground"><span className="md:hidden">Total spent</span><span className="max-md:hidden">Spent, and what was left</span></span>}
      </div>
      {starts.length === 0 ? (
        <p className="px-4 pt-1 pb-4 text-ink-2 md:px-6 md:pb-6">Appears after your first full cycle with a monthly budget</p>
      ) : (
        <>
          <ul className="px-4 pb-2 md:hidden">
            {[...totals].reverse().map(({ start, spent, over }) => (
              <li key={start} className="flex min-h-15 items-center justify-between gap-3 border-t border-border py-2 first:border-t-0">
                <div className="min-w-0">
                  <p>{monthLabel(start)}</p>
                  <p className="text-meta text-muted-foreground">
                    {over.length === 0 ? 'All within limits' : over.map(({ name, by, currency }) => `${name} over by ${formatCurrency(by, currency)}`).join(', ')}
                  </p>
                </div>
                <span className="money shrink-0 text-right">{Object.entries(spent).map(([currency, amount]) => formatCurrency(amount, currency)).join(', ')}</span>
              </li>
            ))}
          </ul>
          <div className="max-md:hidden">
            <Table aria-labelledby="past-cycles-heading" className="table-fixed">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[28%]">Budget</TableHead>
                  {starts.map((start) => <TableHead key={start} className="text-right">{monthLabel(start)}</TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="truncate">{row.name}</TableCell>
                    {row.cells.map((cell, index) => (
                      <TableCell key={starts[index]} className="text-right">
                        {cell
                          ? <span className="inline-flex flex-col justify-end gap-x-3 xl:flex-row"><span className="money">{formatCurrency(cell.spent, row.currency)}</span><span className="text-meta xl:min-w-27"><Left left={cell.left} currency={row.currency} /></span></span>
                          : <span className="text-muted-foreground">No budget</span>}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  )
}

/** One budget's closed cycles, newest first, with the limit each one had. */
export function BudgetHistory({ budget }: { budget: Budget }) {
  const history = [...(budget.history ?? [])].reverse()
  if (history.length === 0) return null
  const rollover = budget.rollover_enabled && canRollover(budget.period)
  return (
    <section aria-labelledby="budget-history-heading">
      <h3 id="budget-history-heading" className="mb-2 font-medium">Past cycles</h3>
      <div className="overflow-hidden rounded-lg border border-border">
        <Table className="[&_tbody_td]:h-10">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Cycle</TableHead>
              {rollover && <TableHead className="text-right max-md:hidden">Carried in</TableHead>}
              <TableHead className="text-right">Limit</TableHead>
              <TableHead className="text-right">Spent</TableHead>
              <TableHead className="text-right">Result</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {history.map((entry) => {
              const limit = entry.budget_amount + entry.rollover_in
              return (
                <TableRow key={entry.period_start}>
                  <TableCell className="whitespace-nowrap">{monthLabel(entry.period_start, true)}</TableCell>
                  {rollover && <TableCell className={cn('money text-right max-md:hidden', entry.rollover_in < 0 ? 'text-expense' : 'text-ink-2')}>{formatCurrency(entry.rollover_in, entry.currency)}</TableCell>}
                  <TableCell className="money text-right text-ink-2">{formatCurrency(limit, entry.currency)}</TableCell>
                  <TableCell className="money text-right">{formatCurrency(entry.spent_amount, entry.currency)}</TableCell>
                  <TableCell className="text-right text-meta"><Left left={limit - entry.spent_amount} currency={entry.currency} /></TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
