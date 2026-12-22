import type { ReactNode } from 'react'
import { Meter } from '@/components/ui/meter'
import { daysUntilDayOfMonth, getCreditCardSpending, getCreditUtilizationPct, nextDayOfMonthDate } from '@/lib/creditCards'
import { formatNet } from '@/lib/formatNet'
import { afterScheduledLabel } from '@/lib/scheduledBalances'
import { utilizationMeterTone } from '@/lib/utilizationTone'
import { formatCurrency, formatDate, getLocalDateString } from '@/lib/utils'
import type { Account } from '@/types'

function daysAway(days: number | null): string | undefined {
  if (days === null) return undefined
  return days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`
}

/** The next date a day of the month falls on, or null when the card has none set. */
function nextDate(day: number | null | undefined): { date: string; away: string | undefined } | null {
  const date = nextDayOfMonthDate(day)
  return date && { date: formatDate(getLocalDateString(date)), away: daysAway(daysUntilDayOfMonth(day)) }
}

function Figure({ label, value, note, money = false }: { label: string; value: ReactNode; note?: ReactNode; money?: boolean }) {
  return (
    <div className="min-w-0 max-md:flex max-md:items-baseline max-md:justify-between max-md:gap-4 max-md:border-t max-md:border-border max-md:py-2.5">
      <p className="text-ink-2 md:text-meta md:text-muted-foreground">{label}</p>
      <p className={`md:mt-1 md:text-figure md:leading-9 md:font-medium ${money ? 'money' : ''}`}>
        {value}{note && <span className="md:hidden">, {note}</span>}
      </p>
      {note && <p className="mt-1 text-meta text-ink-2 max-md:hidden">{note}</p>}
    </div>
  )
}

/** What the account holds or owes, and the dates that matter (LED-368). `children` is the phone's Pay button. */
export function AccountSummaryCard({ account, scheduled, cycleNet, cycleLabel, children }: {
  account: Account
  /** Entries dated after today that the balance already holds (LED-251). */
  scheduled: number
  cycleNet: Record<string, number>
  cycleLabel: string
  children?: ReactNode
}) {
  const card = account.type === 'credit_card'
  const { currency } = account
  const scheduledNote = afterScheduledLabel(scheduled, currency, formatCurrency)
  const limit = card ? account.credit_limit : null
  const used = limit ? getCreditUtilizationPct(account) : 0
  const target = account.utilization_target_pct ?? 30
  const closes = nextDate(account.statement_day)
  const due = nextDate(account.due_day)
  return (
    <section aria-label="Account summary" className="rounded-xl border border-border bg-card p-4 md:p-6">
      <div className="grid md:grid-cols-[2fr_1fr_1fr] md:gap-6">
        <div className="min-w-0 max-md:pb-4">
          <p className="text-meta text-muted-foreground">{card ? 'Balance owed' : 'Balance'}</p>
          <p className="money money-display mt-1 text-figure leading-9 font-medium break-words">
            {formatCurrency(card ? getCreditCardSpending(account) : account.balance, currency)}
          </p>
          {limit ? (
            <>
              <Meter className="mt-3" value={used} mark={target} tone={utilizationMeterTone(used, target)} label={`${used.toFixed(0)}% of the credit limit used, target ${target}%`} />
              <p className="mt-2 text-meta text-ink-2">
                {used.toFixed(0)}% of <span className="money">{formatCurrency(limit, currency)}</span> used, target {target}%
              </p>
            </>
          ) : card && <p className="mt-1 text-meta text-ink-2">No credit limit set</p>}
          {scheduledNote && <p className="mt-1 text-meta text-ink-2">{scheduledNote}</p>}
        </div>
        {card ? (
          <>
            <Figure label="Statement closes" value={closes?.date ?? 'Not set'} note={closes?.away} />
            <Figure label="Payment due" value={due?.date ?? 'Not set'} note={due?.away} />
          </>
        ) : (
          <Figure label="This cycle" value={formatNet(cycleNet) || formatCurrency(0, currency)} note={cycleLabel} money />
        )}
      </div>
      {children}
    </section>
  )
}
