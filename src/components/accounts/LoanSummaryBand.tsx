import type { ReactNode } from 'react'
import { Progress } from '@/components/ui/progress'
import { SkeletonText } from '@/components/ui/skeleton'
import type { LoanProgress } from '@/lib/accountsOverview'
import { formatMonthYear } from '@/lib/loanOverview'
import type { LoadState } from '@/lib/loadState'
import { formatCurrency } from '@/lib/utils'

const UNREAD = '—'

function Figure({ label, value, muted = false, children }: { label: string; value: ReactNode; muted?: boolean; children?: ReactNode }) {
  return (
    <div className="min-w-0 bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 truncate text-xl font-semibold sm:text-2xl ${muted ? 'text-muted-foreground' : ''}`}>{value}</p>
      <div className="mt-1 text-xs text-muted-foreground">{children}</div>
    </div>
  )
}

/** What the loan owes, how much is repaid and when it ends (LED-356). */
export function LoanSummaryBand({ owed, currency, state, activeCount, repayment, debtFree, unitemized, scheduled }: {
  owed: number
  currency: string
  /** The purchases' read: Outstanding comes from the account, the other two figures from the purchases. */
  state: LoadState
  activeCount: number
  repayment: LoanProgress | null
  /** "YYYY-MM", or null with nothing left to pay. */
  debtFree: string | null
  /** Part of the loan is in no purchase, so the schedule ends before the debt does. */
  unitemized: boolean
  /** "after − $50.00 scheduled", when payments dated later are already in the balance (LED-251). */
  scheduled: string | null
}) {
  const unread = state === 'error'
  const loading = state === 'loading'
  const placeholder = unread ? UNREAD : <SkeletonText className="w-20" />
  const waiting = unread || loading
  const note = unread ? "Couldn't load your purchases" : null

  return (
    <section aria-label="Loan summary" className="grid gap-px overflow-hidden rounded-xl border border-border bg-border/60 sm:grid-cols-3">
      <Figure label="Outstanding" value={<span className="money">{formatCurrency(owed, currency)}</span>}>
        {[
          waiting ? note : activeCount > 0 ? `${activeCount} active purchase${activeCount === 1 ? '' : 's'}` : repayment ? 'Every purchase is paid off' : 'No financed purchases',
          scheduled,
        ].filter(Boolean).join(' · ')}
      </Figure>
      {(waiting || repayment) && (
        <Figure label="Repaid" muted={unread} value={waiting ? placeholder : `${repayment!.pct < 100 ? Math.min(99, Math.round(repayment!.pct)) : 100}%`}>
          {!waiting && repayment && (
            <>
              <Progress value={repayment.pct} aria-label="Repaid" className="mb-1.5" />
              {repayment.paidInstallments} of {repayment.totalInstallments} installments
            </>
          )}
        </Figure>
      )}
      {(waiting || repayment) && (
        <Figure label="Debt-free" muted={unread || (!loading && !debtFree)} value={waiting ? placeholder : debtFree ? formatMonthYear(debtFree) : unitemized ? 'Not scheduled' : 'Now'}>
          {!waiting && (debtFree
            ? unitemized ? 'Not counting the unitemized balance' : 'If each installment is paid on time'
            : unitemized ? 'The rest of the balance has no purchase' : 'Nothing left to pay')}
        </Figure>
      )}
    </section>
  )
}
