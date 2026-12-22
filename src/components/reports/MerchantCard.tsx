import { CardHeading } from '@/components/ui/card-heading'
import { Meter } from '@/components/ui/meter'
import { SkeletonCard } from '@/components/ui/skeleton'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import type { MerchantRow } from '@/lib/merchantBreakdown'
import { formatCurrency } from '@/lib/utils'

/** The ten largest merchants in the report's dates. */
export function MerchantCard({ rows, dates, loading, currency, excludedCurrencies }: { rows: MerchantRow[]; dates: string; loading: boolean; currency: string; excludedCurrencies: string[] }) {
  if (loading) return <SkeletonCard rows={8} />
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-4 md:p-6">
      <CardHeading title="Spending by merchant" className="mb-2"><span className="text-meta text-muted-foreground">{dates}</span></CardHeading>
      <UnratedCurrencyNotice currencies={excludedCurrencies} />
      {rows.length === 0 ? <p className="py-12 text-center text-muted-foreground">No expenses in this period</p> : (
        <ul>
          {rows.map((row) => (
            <li key={row.displayName} className="flex min-h-9.5 items-center gap-3">
              <span className="flex min-w-0 flex-[1.4] items-baseline gap-2">
                <span className="truncate">{row.displayName}</span>
                {row.count > 1 && <span className="shrink-0 text-meta text-muted-foreground">{row.count} times</span>}
              </span>
              <span className="min-w-0 flex-1"><Meter value={(row.amount / rows[0].amount) * 100} label={`${row.displayName}: ${formatCurrency(row.amount, currency)}`} /></span>
              <span className="money min-w-22 text-right">{formatCurrency(row.amount, currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
