import type { ReactNode } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isPaidOff, paidInstallments, purchaseEndDate, monthlyRateLabel } from '@/lib/loanOverview'
import { labelAllocationInstallments, splitPurchaseProgress } from '@/lib/loanSummary'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { LoanPaymentAllocation, LoanPurchase } from '@/types'

/** Everything about one purchase that its table row leaves out (LED-360). Same shape as EntryDetail. */
export function LoanPurchaseDetail({ purchase, allocations, currency, onEdit, onRemove }: {
  purchase: LoanPurchase
  allocations: LoanPaymentAllocation[]
  currency: string
  onEdit: () => void
  onRemove: () => void
}) {
  const money = (amount: number) => formatCurrency(amount, currency)
  const paidOff = isPaidOff(purchase)
  const split = splitPurchaseProgress(purchase)
  const labels = labelAllocationInstallments([purchase], allocations)
  const payments = allocations
    .filter((allocation) => allocation.loan_purchase_id === purchase.id)
    .sort((left, right) => (right.transaction?.date ?? '').localeCompare(left.transaction?.date ?? '') || right.created_at.localeCompare(left.created_at))
  const interest = purchase.total_payable - purchase.principal_amount

  const rows: [string, ReactNode][] = [
    ['Installments', `${paidInstallments(purchase, allocations)} of ${purchase.term_months} paid`],
    ['Monthly', <span className="money">{money(purchase.monthly_installment)}</span>],
    ['Price', <span className="money">{money(purchase.principal_amount)}</span>],
    ['Rate', purchase.monthly_interest_rate > 0 ? monthlyRateLabel(purchase.monthly_interest_rate) : 'No interest'],
    ...(purchase.monthly_interest_rate > 0 && interest > 0
      ? [['Interest over the term', <span className="money">{money(interest)}</span>] as [string, ReactNode]]
      : []),
    ['First due', formatDate(purchase.first_due_date)],
    ['Last due', formatDate(purchaseEndDate(purchase))],
    ['Category', purchase.category?.name ?? 'Uncategorized'],
    ...(purchase.notes ? [['Note', purchase.notes] as [string, ReactNode]] : []),
  ]

  return (
    <div className="space-y-5">
      <div>
        <p className="break-words text-ink-2">{purchase.name}</p>
        <p className="money money-display mt-1 text-figure leading-9 font-medium break-words">{money(paidOff ? purchase.total_payable : purchase.remaining_balance ?? purchase.total_payable)}</p>
        <p className="mt-1 text-meta text-muted-foreground">{paidOff ? 'Paid in full' : <>left of <span className="money">{money(purchase.total_payable)}</span></>}</p>
      </div>

      <div className="space-y-2 text-meta">
        <div
          role="img"
          aria-label={`${money(split.repaidAmount)} paid through Ledger, ${money(split.importedAmount)} imported as already paid, of ${money(purchase.total_payable)}`}
          className="flex h-1.5 overflow-hidden rounded-full bg-track"
        >
          <div className="h-full bg-primary/40" style={{ width: `${split.importedPct}%` }} />
          <div className="h-full bg-primary" style={{ width: `${split.repaidPct}%` }} />
        </div>
        <p className="flex items-center gap-2">
          <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
          <span className="min-w-0 flex-1 text-muted-foreground">Paid through Ledger</span>
          <span className="money">{money(split.repaidAmount)}</span>
        </p>
        {split.importedAmount > 0 && (
          <p className="flex items-center gap-2">
            <span className="size-2 shrink-0 rounded-full bg-primary/40" aria-hidden />
            <span className="min-w-0 flex-1 text-muted-foreground">Imported as already paid</span>
            <span className="money">{money(split.importedAmount)}</span>
          </p>
        )}
      </div>

      <dl className="divide-y divide-border border-y border-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3 text-sm">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right break-words">{value}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="purchase-payments-title">
        <h3 id="purchase-payments-title" className="text-sm font-medium">Payments</h3>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">None through Ledger yet</p>
        ) : (
          <ul className="mt-1 divide-y divide-border">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                <span className="min-w-0">
                  {labels.get(payment.id) ?? 'Payment'}
                  {payment.transaction?.date && <span className="text-muted-foreground">, {formatDate(payment.transaction.date)}</span>}
                </span>
                <span className="money shrink-0">{money(payment.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={onEdit}><Pencil />Edit</Button>
        <Button variant="outline" className="text-destructive" onClick={onRemove}><Trash2 />Remove</Button>
      </div>
    </div>
  )
}
