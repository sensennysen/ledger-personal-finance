import { nextDayOfMonthDate } from '@/lib/creditCards'
import { utilizationMeterTone } from '@/lib/utilizationTone'
import { formatCurrency, formatDate, getLocalDateString } from '@/lib/utils'
import type { CreditCardWithState } from '@/hooks/useDashboardData'
import { CardLink, DashboardCardHeader } from '@/components/dashboard/DashboardCardHeader'
import { Button } from '@/components/ui/button'
import { Meter } from '@/components/ui/meter'

interface DashboardCreditCardMonitorProps {
  creditCards: CreditCardWithState[]
  onPay: (accountId: string) => void
  className?: string
  style?: React.CSSProperties
}

const dayDate = (day: number | null | undefined) => {
  const date = nextDayOfMonthDate(day)
  return date ? formatDate(getLocalDateString(date)) : null
}

function CardDetails({ card, onPay }: { card: CreditCardWithState; onPay: (accountId: string) => void }) {
  const { acc } = card
  const due = dayDate(acc.due_day)
  const rows: [string, string, boolean][] = []
  if (due) rows.push(['Due', due, card.paymentReminder])
  const statement = dayDate(acc.statement_day)
  if (statement) rows.push(['Statement', statement, false])
  if (acc.last_payment_date && acc.last_payment_amount != null) rows.push(['Last paid', formatCurrency(acc.last_payment_amount, acc.currency), false])
  return (
    <>
      <p>{acc.name}</p>
      <p className="money mt-1 text-xl font-medium">{formatCurrency(card.spending, acc.currency)}</p>
      {!!acc.credit_limit && (
        <>
          <Meter className="mt-3" value={card.utilizationPct} tone={utilizationMeterTone(card.utilizationPct, card.targetPct)} label={`${acc.name}: ${Math.round(card.utilizationPct)}% of its limit used`} />
          <p className="mt-2 text-meta text-ink-2">
            {Math.round(card.utilizationPct)}% of <span className="money">{formatCurrency(acc.credit_limit, acc.currency)}</span>
            <span className="md:hidden">{due && `, due ${due}`}</span>
          </p>
        </>
      )}
      <dl className="mt-3 max-md:hidden">
        {rows.map(([label, value, attention]) => (
          <div key={label} className="flex min-h-8 items-center justify-between gap-3">
            <dt className="text-ink-2">{label}</dt>
            <dd className={attention ? 'money font-medium text-warning' : 'money'}>{value}</dd>
          </div>
        ))}
      </dl>
      {card.spending > 0 && (
        <Button variant="outline" className="mt-4" onClick={() => onPay(acc.id)}>Pay card</Button>
      )}
    </>
  )
}

// One card shows its dates and Pay; several share the card as rows, each a link to its own page (LED-365).
export function DashboardCreditCardMonitor({ creditCards, onPay, className = '', style }: DashboardCreditCardMonitorProps) {
  const only = creditCards.length === 1 ? creditCards[0] : null
  return (
    <section className={`rounded-xl border border-border bg-card p-4 md:p-6 ${className}`} style={style}>
      <DashboardCardHeader
        title={only ? 'Credit card' : 'Credit cards'}
        action={<CardLink to={only ? `/accounts/${only.acc.id}` : '/accounts'}>{only ? 'View card' : 'All accounts'}</CardLink>}
      />
      {only ? (
        <CardDetails card={only} onPay={onPay} />
      ) : (
        <ul className="divide-y divide-border">
          {creditCards.map((card) => {
            const due = dayDate(card.acc.due_day)
            return (
              <li key={card.acc.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-baseline justify-between gap-3">
                  <CardLink to={`/accounts/${card.acc.id}`}>{card.acc.name}</CardLink>
                  <span className="money">{formatCurrency(card.spending, card.acc.currency)}</span>
                </div>
                {!!card.acc.credit_limit && (
                  <Meter value={card.utilizationPct} tone={utilizationMeterTone(card.utilizationPct, card.targetPct)} label={`${card.acc.name}: ${Math.round(card.utilizationPct)}% of its limit used`} />
                )}
                <p className="text-meta text-muted-foreground">
                  {card.acc.credit_limit ? `${Math.round(card.utilizationPct)}% used` : 'No credit limit set'}
                  {due && <span className={card.paymentReminder ? 'font-medium text-warning' : ''}>, due {due}</span>}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
