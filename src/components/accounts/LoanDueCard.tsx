import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SkeletonText } from '@/components/ui/skeleton'
import { daysUntilDate } from '@/lib/accountsOverview'
import type { LoanDeadline } from '@/lib/loanInstallments'
import { splitDueItems } from '@/lib/loanOverview'
import { formatOverdue } from '@/lib/loans'
import type { LoadState } from '@/lib/loadState'
import { formatCurrency, formatDateShort } from '@/lib/utils'
import type { LoanPurchase } from '@/types'

/** The next deadline and the one way to pay it (LED-357). */
export function LoanDueCard({ deadline, purchases, currency, state, onPay, compact = false, children }: {
  deadline: LoanDeadline | null
  purchases: Pick<LoanPurchase, 'id' | 'term_months'>[]
  currency: string
  /** The purchases' read: the deadlines come from it. */
  state: LoadState
  /** Opens the repayment form, prefilled when there is a deadline. */
  onPay: () => void
  /** Phones: every item starts folded (LED-362). */
  compact?: boolean
  /** The monthly chart, on phones. */
  children?: ReactNode
}) {
  const [expanded, setExpanded] = useState(false)
  const terms = new Map(purchases.map((purchase) => [purchase.id, purchase.term_months]))
  const days = deadline ? daysUntilDate(deadline.dueDate, new Date()) : null
  const overdue = days === null ? null : formatOverdue(days)
  const items = deadline?.items ?? []
  const { top, rest } = splitDueItems(items, compact && items.length > 1 ? 0 : undefined)

  if (state === 'loading') {
    return (
      <section className="space-y-3 rounded-xl border border-border bg-card p-4" aria-busy="true" aria-label="Loading what is due next">
        <p className="text-sm"><SkeletonText className="w-24" /></p>
        <p className="text-figure"><SkeletonText className="w-32" /></p>
        <p className="text-sm"><SkeletonText className="w-48" /></p>
      </section>
    )
  }

  if (!deadline) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="loan-due-title">
        <h2 id="loan-due-title" className="text-sm font-semibold">
          {state === 'error' ? "Couldn't load what's due next" : 'Nothing due'}
        </h2>
        <Button variant="outline" className="max-md:h-11" onClick={onPay}>Make a payment</Button>
      </section>
    )
  }

  const itemRow = (item: LoanDeadline['items'][number]) => (
    <li key={`${item.purchaseId}-${item.installmentNumber}`} className="flex items-baseline justify-between gap-3">
      <span className="min-w-0 truncate">
        {item.purchaseName}
        <span className="text-muted-foreground"> · {item.installmentNumber} of {terms.get(item.purchaseId) ?? item.installmentNumber}</span>
      </span>
      <span className="money shrink-0">{formatCurrency(item.remainingAmount, currency)}</span>
    </li>
  )

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4" aria-labelledby="loan-due-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="loan-due-title" className="text-sm font-semibold">Due {formatDateShort(deadline.dueDate)}</h2>
        <span className={overdue ? 'text-xs font-medium text-expense' : 'text-xs text-muted-foreground'}>
          {overdue ?? (days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`)}
        </span>
      </div>
      <p className="money money-display text-figure font-medium">{formatCurrency(deadline.total, currency)}</p>
      {children}
      <div className="space-y-2 text-meta">
        {top.length > 0 && <ul className="space-y-1.5">{top.map(itemRow)}</ul>}
        {rest.length > 0 && (
          <>
            <ul id="loan-due-rest" hidden={!expanded} className="space-y-1.5">{rest.map(itemRow)}</ul>
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls="loan-due-rest"
              onClick={() => setExpanded(!expanded)}
              className="-ml-1 flex min-h-8 items-center gap-1 rounded-md px-1 text-primary hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring max-md:min-h-11"
            >
              {expanded ? 'Show fewer' : top.length > 0 ? `${rest.length} more purchases` : `See the ${rest.length} purchases`}
              <ChevronDown className={`size-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden />
            </button>
          </>
        )}
      </div>
      <Button className="mt-auto w-full max-md:h-11" onClick={onPay}>Pay {formatCurrency(deadline.total, currency)}</Button>
    </section>
  )
}
