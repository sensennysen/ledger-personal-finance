import { comingUpDue } from '@/lib/cycleSpending'
import { cn, formatCurrency, formatDate, getLocalDateString } from '@/lib/utils'
import type { UpcomingBill } from '@/hooks/useDashboardData'
import { CardLink, DashboardCardHeader } from '@/components/dashboard/DashboardCardHeader'
import { Button } from '@/components/ui/button'
import { EntryAmount } from '@/components/ui/entry-amount'
import { SkeletonText } from '@/components/ui/skeleton'

interface DashboardComingUpCardProps {
  bills: UpcomingBill[]
  isCurrentMonth: boolean
  monthLabel: string
  loading: boolean
  /** The read behind this card failed with nothing to show; never pass that off as empty. */
  unavailable?: boolean
  currency: string
  /** Opens the repayment form for a loan bill or a card's due date. */
  onPay: (payment: NonNullable<UpcomingBill['payment']>) => void
  className?: string
  style?: React.CSSProperties
}

const DESKTOP_LIMIT = 6
const PHONE_LIMIT = 4

function overdueLabel(daysUntil: number): string {
  return daysUntil === -1 ? '1 day overdue' : `${-daysUntil} days overdue`
}

// What arrives and what is due next, past the end of the cycle (LED-365): rent on the 1st matters on the 22nd.
export function DashboardComingUpCard({
  bills,
  isCurrentMonth,
  monthLabel,
  loading,
  unavailable = false,
  currency,
  onPay,
  className = '',
  style,
}: DashboardComingUpCardProps) {
  const shown = bills.slice(0, DESKTOP_LIMIT)
  const due = comingUpDue(shown.map((bill) => ({ type: bill.type, amount: bill.converted, date: getLocalDateString(bill.nextDue) })))
  return (
    <section className={`flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 md:p-6 ${className}`} style={style}>
      <DashboardCardHeader
        title={isCurrentMonth ? 'Coming up' : `Due in ${monthLabel}`}
        action={<CardLink to="/transactions?recurring=1">All recurring</CardLink>}
      />
      {loading ? (
        <ul className="divide-y divide-border" aria-busy="true">
          {[0, 1, 2, 3].map((item) => (
            <li key={item} className="flex h-11 items-center gap-4"><SkeletonText className="w-12" /><SkeletonText className="w-32" /><span className="flex-1" /><SkeletonText className="w-20" /></li>
          ))}
        </ul>
      ) : unavailable ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Couldn't load your bills</p>
      ) : shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {isCurrentMonth ? 'Nothing repeating is due in the next 30 days' : 'Nothing repeating fell due'}
        </p>
      ) : (
        <>
          <ul>
            {shown.map((bill, index) => {
              const overdue = bill.daysUntil !== null && bill.daysUntil < 0
              return (
                <li
                  key={bill.key}
                  className={cn(
                    'flex min-h-11 items-center gap-3 border-b',
                    // The line under a payday is heavier: what follows is paid out of it.
                    bill.type === 'income' && index < shown.length - 1 ? 'border-input' : 'border-border',
                    index === shown.length - 1 && 'border-b-0',
                    index === PHONE_LIMIT - 1 && 'max-md:border-b-0',
                    index >= PHONE_LIMIT && 'max-md:hidden',
                  )}
                >
                  <span className="money min-w-13 shrink-0 text-meta whitespace-nowrap text-muted-foreground">{formatDate(getLocalDateString(bill.nextDue))}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{bill.title}</span>
                    {overdue && <span className="block text-xs font-medium text-expense">{overdueLabel(bill.daysUntil!)}</span>}
                  </span>
                  {bill.payment && (
                    <Button variant="outline" size="sm" aria-label={`Pay ${bill.title}`} onClick={() => onPay(bill.payment!)}>Pay</Button>
                  )}
                  <EntryAmount type={bill.type} amount={bill.amount} currency={bill.currency} />
                </li>
              )
            })}
          </ul>
          {due && (
            <p className="mt-auto border-t border-input pt-3 text-meta text-ink-2 max-md:hidden">
              <span className="money">{formatCurrency(due.total, currency)}</span> due {due.afterPayday ? 'between payday and' : 'by'} {formatDate(due.until)}
            </p>
          )}
        </>
      )}
    </section>
  )
}
