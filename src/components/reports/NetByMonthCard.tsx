import { CardHeading } from '@/components/ui/card-heading'
import { SkeletonCard } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { signPrefix } from '@/lib/netSign'
import { cn, formatCurrency } from '@/lib/utils'

export interface MonthRow {
  label: string
  income: number
  expenses: number
}

/** Income, expenses and what was left, month by month: a table, or newest first as a list on phones. */
export function NetByMonthCard({ rows, loading, currency, className = '' }: { rows: MonthRow[]; loading: boolean; currency: string; className?: string }) {
  if (loading) return <SkeletonCard rows={4} className={className} />
  const signed = (net: number) => `${signPrefix(net)}${formatCurrency(Math.abs(net), currency)}`
  const income = rows.reduce((sum, row) => sum + row.income, 0)
  const expenses = rows.reduce((sum, row) => sum + row.expenses, 0)
  const tone = (net: number) => (net > 0 ? 'text-income' : '')
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border border-border bg-card ${className}`}>
      <CardHeading title="Net by month" className="px-4 pt-4 pb-2 md:px-6 md:pt-5" />
      <ul className="px-4 pb-2 md:hidden">
        {rows.toReversed().map((row) => (
          <li key={row.label} className="flex min-h-15 items-center justify-between gap-3 border-t border-border first:border-t-0">
            <span className="min-w-0">{row.label}<span className="block text-meta text-muted-foreground"><span className="money">{formatCurrency(row.income, currency)}</span> in, <span className="money">{formatCurrency(row.expenses, currency)}</span> out</span></span>
            <span className={cn('money', tone(row.income - row.expenses))}>{signed(row.income - row.expenses)}</span>
          </li>
        ))}
      </ul>
      <div className="max-md:hidden">
        <Table aria-label="Net by month">
          <TableHeader>
            <TableRow className="hover:bg-transparent"><TableHead>Month</TableHead><TableHead className="text-right">Income</TableHead><TableHead className="text-right">Expenses</TableHead><TableHead className="text-right">Net</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.label}>
                <TableCell className="whitespace-nowrap">{row.label}</TableCell>
                <TableCell className={cn('money text-right', row.income > 0 && 'text-income')}>{formatCurrency(row.income, currency)}</TableCell>
                <TableCell className="money text-right">{formatCurrency(row.expenses, currency)}</TableCell>
                <TableCell className={cn('money text-right', tone(row.income - row.expenses))}>{signed(row.income - row.expenses)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell className="money text-right">{formatCurrency(income, currency)}</TableCell>
              <TableCell className="money text-right">{formatCurrency(expenses, currency)}</TableCell>
              <TableCell className="text-right"><span className="money total-rule inline-block">{signed(income - expenses)}</span></TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </section>
  )
}
