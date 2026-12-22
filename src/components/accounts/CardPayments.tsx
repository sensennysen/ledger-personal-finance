import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SkeletonText } from '@/components/ui/skeleton'
import type { LoadState } from '@/lib/loadState'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { Account, CreditCardPayment } from '@/types'

const SHOWN = 4

/** What was paid to a card, newest first. */
export function PastPayments({ rows, state, error, currency }: { rows: CreditCardPayment[]; state: LoadState; error: string | null; currency: string }) {
  const [all, setAll] = useState(false)
  if (state === 'loading') return <p aria-busy="true"><SkeletonText className="w-40" /></p>
  if (state === 'error') return <p className="text-meta text-expense" role="alert">{error}</p>
  if (state === 'empty') return <p className="text-meta text-muted-foreground">No payments recorded yet</p>
  return (
    <>
      {state === 'stale-error' && <p className="text-meta text-expense" role="alert">{error}</p>}
      <ul>
        {(all ? rows : rows.slice(0, SHOWN)).map((payment) => (
          <li key={payment.id} className="flex min-h-8 items-center justify-between gap-3">
            <time dateTime={payment.payment_date} className="text-ink-2">{formatDate(payment.payment_date)}</time>
            <span className="money">{formatCurrency(payment.amount, currency)}</span>
          </li>
        ))}
      </ul>
      {rows.length > SHOWN && !all && (
        <Button variant="link" size="sm" className="-ml-2.5" onClick={() => setAll(true)}>Show all {rows.length}</Button>
      )}
    </>
  )
}

/** The one way to pay a card from its page (LED-368). */
export function PayCardButton({ account, due, onPay, canPay }: { account: Account; due: number; onPay: () => void; canPay: boolean }) {
  return (
    <>
      <Button size="lg" className="w-full" variant={due > 0 ? 'default' : 'outline'} onClick={onPay} disabled={!canPay}>
        {due > 0 ? `Pay ${formatCurrency(due, account.currency)}` : 'Record a payment'}
      </Button>
      {!canPay && (
        <p className="mt-2 text-meta text-muted-foreground">Add a cash, bank or wallet account in {account.currency} to pay this card from.</p>
      )}
    </>
  )
}
