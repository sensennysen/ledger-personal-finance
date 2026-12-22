import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { CardLink } from '@/components/dashboard/DashboardCardHeader'
import { Button } from '@/components/ui/button'
import { CardHeading } from '@/components/ui/card-heading'
import { CategoryIcon } from '@/components/ui/category-icon'
import { Meter } from '@/components/ui/meter'
import { SkeletonText } from '@/components/ui/skeleton'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { rollupBreakdown, type CategorySlice } from '@/lib/categoryBreakdown'
import { cn, formatCurrency } from '@/lib/utils'

function formatShare(share: number) {
  if (share > 0 && share < 0.01) return 'less than 1%'
  return `${Math.round(share * 100)}%`
}

const hasSubcategories = (slice: CategorySlice) => slice.subcategories.some((sub) => sub.key !== '__none__')

function Row({ icon, name, amount, share, max, currency }: { icon?: string | null; name: string; amount: number; share: number; max: number; currency: string }) {
  return (
    <div className="flex min-h-9.5 items-center gap-3">
      <CategoryIcon icon={icon} />
      <span className="min-w-0 flex-[1.3] truncate">{name}</span>
      <span className="min-w-0 flex-1"><Meter value={max > 0 ? (amount / max) * 100 : 0} label={`${name}: ${formatShare(share)} of spending`} /></span>
      <span className="money min-w-22 text-right">{formatCurrency(amount, currency)}</span>
    </div>
  )
}

/** Where the money went, largest first, in one list; subcategories open under their category (LED-371). */
export function CategoryBarsCard({ rows, icons, loading, currency, excludedCurrencies, className = '' }: {
  rows: CategorySlice[]
  icons: Map<string, string | null | undefined>
  loading: boolean
  currency: string
  excludedCurrencies: string[]
  className?: string
}) {
  const [split, setSplit] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const { total, top, other } = rollupBreakdown(rows)
  const shown = showAll ? rows : top
  const max = rows[0]?.amount ?? 0
  return (
    <section className={`min-w-0 rounded-xl border border-border bg-card p-4 md:p-6 ${className}`}>
      <CardHeading title="Spending by category" className="mb-2">
        <span className="flex items-center gap-3">
          {!loading && rows.some(hasSubcategories) && <Button variant="ghost" size="sm" aria-pressed={split} onClick={() => setSplit((on) => !on)}>{split ? 'Hide subcategories' : 'Subcategories'}</Button>}
          <span className="max-md:hidden"><CardLink to="/categories">Categories</CardLink></span>
        </span>
      </CardHeading>
      {!loading && <UnratedCurrencyNotice currencies={excludedCurrencies} />}
      {loading ? (
        <ul aria-busy="true">{Array.from({ length: 8 }, (_, index) => <li key={index} className="flex h-9.5 items-center justify-between"><SkeletonText className="w-32" /><SkeletonText className="w-20" /></li>)}</ul>
      ) : rows.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">No expenses in this period</p>
      ) : (
        <>
          <ul>
            {shown.map((slice) => (
              <li key={slice.key}>
                <Row icon={icons.get(slice.key)} name={slice.name} amount={slice.amount} share={slice.share} max={max} currency={currency} />
                {split && hasSubcategories(slice) && (
                  <ul className="mb-2 ml-7 border-l border-border pl-3">
                    {slice.subcategories.map((sub) => (
                      <li key={sub.key} className="flex min-h-7 items-center justify-between gap-3 text-meta text-ink-2">
                        <span className="min-w-0 truncate">{sub.name}</span><span className="money">{formatCurrency(sub.amount, currency)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
            {other && !showAll && <li><Row name={`${other.count} more`} amount={other.amount} share={other.share} max={max} currency={currency} /></li>}
          </ul>
          {other && (
            <Button variant="link" size="sm" className="px-0" aria-expanded={showAll} onClick={() => setShowAll((on) => !on)}>
              {showAll ? 'Show fewer' : `Show all ${rows.length}`}<ChevronDown className={cn(showAll && 'rotate-180')} />
            </Button>
          )}
          <p className="mt-2 flex items-center justify-between border-t border-input pt-3 font-medium">
            Total <span className="money total-rule">{formatCurrency(total, currency)}</span>
          </p>
        </>
      )}
    </section>
  )
}
