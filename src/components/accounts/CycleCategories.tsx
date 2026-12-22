import { Meter } from '@/components/ui/meter'
import { topCategories, type CategorySlice } from '@/lib/categoryBreakdown'
import { formatCurrency } from '@/lib/utils'

/** Where the account's money went this cycle, largest first (LED-98, LED-368). */
export function CycleCategories({ rows, currency }: { rows: CategorySlice[]; currency: string }) {
  if (rows.length === 0) return <p className="text-meta text-muted-foreground">No spending this cycle</p>
  const { top, other } = topCategories(rows)
  const largest = rows[0].amount
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  return (
    <ul className="space-y-4">
      {top.map((row) => (
        <li key={row.key}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate">{row.name}</span>
            <span className="money shrink-0">{formatCurrency(row.amount, currency)}</span>
          </div>
          <Meter value={(row.amount / largest) * 100} label={`${row.name}: ${Math.round((row.amount / total) * 100)}% of spending`} />
        </li>
      ))}
      {other && (
        <li className="flex justify-between gap-3 text-ink-2">
          <span>Other, {other.count} categories</span>
          <span className="money">{formatCurrency(other.amount, currency)}</span>
        </li>
      )}
    </ul>
  )
}
