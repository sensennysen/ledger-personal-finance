import type { ReactNode } from 'react'
import { Meter } from '@/components/ui/meter'
import { SkeletonText } from '@/components/ui/skeleton'
import type { LoanProgress } from '@/lib/accountsOverview'
import { formatMonthYear } from '@/lib/loanOverview'
import type { LoadState } from '@/lib/loadState'
import { cn, formatCurrency } from '@/lib/utils'

/** Past this many the marks are too thin to count, and a bar says the same. */
const MARKS_LIMIT = 96

/** One mark per installment: paid, the next one, and those still to come (LED-368). */
function InstallmentMarks({ paid, total }: { paid: number; total: number }) {
  return (
    <div
      role="img"
      aria-label={`${paid} of ${total} installments paid`}
      className="grid gap-0.75 md:gap-1"
      style={{ gridTemplateColumns: `repeat(${total > 24 ? 24 : Math.max(total, 12)}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn('h-5 rounded-2xs', index < paid ? 'bg-primary' : index === paid ? 'border-2 border-primary bg-accent' : 'bg-track')}
        />
      ))}
    </div>
  )
}

/** What the loan owes, how much is repaid and when it ends (LED-356, LED-368). */
export function LoanSummaryBand({ owed, currency, state, activeCount, repayment, debtFree, unitemized, scheduled, monthly, children }: {
  owed: number
  currency: string
  /** The purchases' read: Outstanding comes from the account, the other figures from the purchases. */
  state: LoadState
  activeCount: number
  repayment: LoanProgress | null
  /** "YYYY-MM", or null with nothing left to pay. */
  debtFree: string | null
  /** Part of the loan is in no purchase, so the schedule ends before the debt does. */
  unitemized: boolean
  /** "after − $50.00 scheduled", when payments dated later are already in the balance (LED-251). */
  scheduled: string | null
  /** What is due each month when every month asks for the same, else null: the months then get the chart. */
  monthly: number | null
  /** The chart of months that differ. */
  children?: ReactNode
}) {
  const unread = state === 'error'
  const loading = state === 'loading'
  const waiting = unread || loading
  const share = repayment ? `${repayment.pct < 100 ? Math.min(99, Math.round(repayment.pct)) : 100}%` : null
  const standing = unread
    ? "Couldn't load your purchases"
    : loading ? null
      : activeCount > 0 ? `${activeCount} active purchase${activeCount === 1 ? '' : 's'}` : repayment ? 'Every purchase is paid off' : 'No financed purchases'
  const end = debtFree ? formatMonthYear(debtFree) : unitemized ? 'Not scheduled' : 'Now'
  const endNote = debtFree
    ? unitemized ? 'Not counting the unitemized balance' : 'If each installment is paid on time'
    : unitemized ? 'The rest of the balance has no purchase' : 'Nothing left to pay'

  return (
    <section aria-label="Loan summary" className="min-w-0 rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="text-meta text-muted-foreground">Outstanding</p>
          <p className="money money-display mt-1 text-figure leading-9 font-medium break-words">{formatCurrency(owed, currency)}</p>
          <p className="mt-1 text-meta text-ink-2">{loading ? <SkeletonText className="w-28" /> : [standing, scheduled].filter(Boolean).join(', ')}</p>
        </div>
        {(loading || (!waiting && repayment)) && (
          // On phones the sentence under the marks names the month already.
          <div className={cn('min-w-0', monthly !== null && debtFree && !unitemized && 'max-sm:hidden')}>
            <p className="text-meta text-muted-foreground">Debt-free</p>
            <p className="mt-1 text-figure leading-9 font-medium">{loading ? <SkeletonText className="w-32" /> : end}</p>
            {!loading && <p className="mt-1 text-meta text-ink-2">{endNote}</p>}
          </div>
        )}
      </div>
      {!waiting && repayment && (
        <div className="mt-6">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="text-title font-medium">{repayment.paidInstallments} of {repayment.totalInstallments} installments paid</h2>
            <span className="text-meta text-ink-2">{share}</span>
          </div>
          {monthly !== null && repayment.totalInstallments <= MARKS_LIMIT
            ? <InstallmentMarks paid={repayment.paidInstallments} total={repayment.totalInstallments} />
            : <Meter value={repayment.pct} label={`${share} repaid`} />}
          {monthly !== null && debtFree && (
            <p className="mt-3 text-meta text-ink-2"><span className="money">{formatCurrency(monthly, currency)}</span> each month until {formatMonthYear(debtFree)}</p>
          )}
        </div>
      )}
      {children && <div className="mt-6">{children}</div>}
    </section>
  )
}
