import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, TrendingUp } from 'lucide-react'
import { useTransactions } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { useAuth } from '@/contexts/AuthContext'
import { useNotify } from '@/contexts/notificationState'
import { useThirteenthMonthPicks } from '@/hooks/useThirteenthMonthPicks'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { PageActions } from '@/components/layout/PageActions'
import { ReportTabs } from '@/components/reports/ReportTabs'
import { Button } from '@/components/ui/button'
import { CardHeading } from '@/components/ui/card-heading'
import { EmptyState } from '@/components/ui/empty-state'
import { InlineLoadError } from '@/components/ui/error-state'
import { offlineNoCopyMessage } from '@/lib/readState'
import { SkeletonText } from '@/components/ui/skeleton'
import { RefreshingRegion } from '@/components/ui/refreshing-region'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { groupByMonth, monthKey, pd851Checklist, salaryOnlySelection } from '@/lib/thirteenthMonth'
import { Pd851Checklist } from '@/components/thirteenth-month/Pd851Checklist'
import type { Transaction } from '@/types'

// --- constants ---

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - i)

// --- helpers ---

function txAmt(tx: Transaction) {
  return tx.amount * (tx.exchange_rate ?? 1)
}

// --- page ---

export default function ThirteenthMonthPage() {
  const { profile } = useAuth()
  const notify = useNotify()
  const currency = profile?.default_currency ?? 'PHP'

  const [year, setYear] = useState(CURRENT_YEAR)
  const picks = useThirteenthMonthPicks(year)

  const startDate = `${year}-01-01`
  const endDate = `${year}-12-31`

  const { transactions: fetched, loading, error, offline, refetch } = useTransactions({ startDate, endDate, type: 'income' })
  // Switching year keeps the last year's records on screen until the new ones arrive (LED-150,
  // keep-previous-data-with-its-key). The hook does not tag its rows, but every row carries its
  // date, so the year the rows belong to is read from them. If the new year's read fails, the old
  // rows are dropped and the error shows, never passed off as the new year.
  const dataYear = fetched.length > 0 ? Number(fetched[0].date.slice(0, 4)) : null
  const mismatch = dataYear !== null && dataYear !== year
  const failed = mismatch && !loading && !!error
  const refreshing = mismatch && !failed
  const transactions = useMemo(() => (failed ? [] : fetched), [failed, fetched])
  // Nothing on screen because the read failed or there is no copy offline: never "no income" or a $0 estimate.
  const unread = !!error && !loading && transactions.length === 0
  const shownYear = refreshing ? dataYear : year
  const { transactions: anyIncomeEver, loading: anyIncomeLoading } = useTransactions({ type: 'income', limit: 1 })
  // The categories the user marked as salary (LED-236), by id.
  const { categories, loading: categoriesLoading, error: categoriesError, refetch: refetchCategories } = useCategories()
  // Without the categories the flag can't be read; say so rather than auto-select nothing.
  const salaryFlagsUnavailable = categoriesLoading || (!!categoriesError && categories.length === 0)
  const salaryCategoryIds = useMemo(
    () => new Set(categories.filter((category) => category.counts_as_salary).map((category) => category.id)),
    [categories]
  )

  const handleYearChange = (v: string) => {
    if (!v) return
    const y = Number(v)
    setYear(y)
  }

  // While the old year is still showing, its own saved picks apply, not the new year's. A year never
  // saved starts from the salary records, the only pay PD 851 counts. That needs both reads: picks or
  // categories that could not be read are never passed off as a choice, so the estimate waits for them.
  const shownPicks = picks.forYear(shownYear!)
  const picksFailed = shownPicks.picks === null && shownPicks.error !== null
  const picksUnavailable = shownPicks.picks === null && (shownPicks.loading || picksFailed || salaryFlagsUnavailable)
  const effectiveIncluded = useMemo(
    () => shownPicks.picks ?? (picksUnavailable ? new Set<string>() : salaryOnlySelection(transactions, salaryCategoryIds)),
    [shownPicks.picks, picksUnavailable, transactions, salaryCategoryIds]
  )
  const noEstimate = picksUnavailable || unread
  const showSkeleton = (loading && !refreshing)
    || (shownPicks.picks === null && !picksFailed && (shownPicks.loading || categoriesLoading))

  const updateIncluded = async (next: Set<string>) => {
    // Editing on top of picks that failed to load would replace them with a guess.
    if (picksUnavailable) return
    const forYear = shownYear!
    const { error } = await picks.save(forYear, next)
    if (!error) return
    notify({
      severity: 'failure',
      title: `Couldn't save your ${forYear} picks`,
      body: error,
      action: { label: 'Retry', run: () => void updateIncluded(next) },
    })
  }

  const byMonth = useMemo(() => groupByMonth(transactions).toReversed(), [transactions])

  const { totalIncluded, monthsWithIncome } = useMemo(() => {
    let totalIncluded = 0
    const monthsSet = new Set<string>()
    for (const tx of transactions) {
      if (!effectiveIncluded.has(tx.id)) continue
      totalIncluded += txAmt(tx)
      monthsSet.add(monthKey(tx.date))
    }
    return { totalIncluded, monthsWithIncome: monthsSet.size }
  }, [transactions, effectiveIncluded])

  const thirteenthMonthPay = totalIncluded / 12

  const monthIncludedTotal = (txs: Transaction[]) =>
    txs.filter((t) => effectiveIncluded.has(t.id)).reduce((s, t) => s + txAmt(t), 0)
  const monthAllChecked = (txs: Transaction[]) => txs.every((t) => effectiveIncluded.has(t.id))
  const monthSomeChecked = (txs: Transaction[]) => txs.some((t) => effectiveIncluded.has(t.id))

  const toggleMonth = (txs: Transaction[]) => {
    const allOn = monthAllChecked(txs)
    const next = new Set(effectiveIncluded)
    for (const t of txs) {
      if (allOn) next.delete(t.id)
      else next.add(t.id)
    }
    updateIncluded(next)
  }

  const toggleTx = (id: string) => {
    const next = new Set(effectiveIncluded)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    updateIncluded(next)
  }

  const checklist = useMemo(
    () => pd851Checklist(transactions, effectiveIncluded, salaryCategoryIds),
    [transactions, effectiveIncluded, salaryCategoryIds]
  )

  const includedCount = transactions.filter((t) => effectiveIncluded.has(t.id)).length
  const salaryOnly = useMemo(() => salaryOnlySelection(transactions, salaryCategoryIds), [transactions, salaryCategoryIds])
  const holds = (choice: Set<string>) => !picksUnavailable && choice.size === includedCount && [...choice].every((id) => effectiveIncluded.has(id))
  const choices = [
    { label: 'Salary only', choice: salaryOnly, disabled: salaryFlagsUnavailable || picksUnavailable },
    { label: 'All', choice: new Set(transactions.map((t) => t.id)), disabled: picksUnavailable },
    { label: 'None', choice: new Set<string>(), disabled: picksUnavailable },
  ]
  const active = choices.find(({ choice }) => holds(choice))
  const hasRecords = !showSkeleton && transactions.length > 0
  const rowClass = 'flex min-h-11 items-center gap-3 border-t border-border px-4 md:gap-4 md:px-6'

  return (
    <div className="page-shell space-y-4 py-4 md:space-y-5 md:pt-0 md:pb-8">
      <ReportTabs value="thirteenth" />
      <PageActions>
        <Select value={String(year)} onValueChange={(v) => v && handleYearChange(v)}>
          <SelectTrigger className="w-28 data-[size=default]:h-(--control-h)" aria-label="Year"><SelectValue /></SelectTrigger>
          <SelectContent>
            {YEAR_OPTIONS.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
          </SelectContent>
        </Select>
      </PageActions>

      {unread && (
        <InlineLoadError
          message={offline
            ? offlineNoCopyMessage(`your ${year} income records`)
            : "Couldn't load your income records, so there is no estimate yet."}
          onRetry={() => void refetch()}
        />
      )}
      {shownPicks.error && !shownPicks.loading && (
        <InlineLoadError
          message={shownPicks.picks === null
            ? `Couldn't load your saved picks for ${shownYear}, so there is no estimate yet.`
            : shownPicks.error.message}
          onRetry={() => void picks.reload(shownYear!)}
        />
      )}
      {hasRecords && categoriesError && categories.length === 0 && (
        <InlineLoadError
          message={shownPicks.picks === null
            ? "Couldn't load your categories, so there is no estimate yet."
            : "Couldn't load your categories, so Salary only can't tell which count as salary."}
          onRetry={() => void refetchCategories()}
        />
      )}

      <RefreshingRegion refreshing={refreshing} label={`Loading ${year}…`}>
        <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="space-y-4 md:space-y-5 xl:order-2">
            <section className="rounded-xl border border-border bg-card p-4 md:p-6">
              <h2 className="text-meta font-normal text-muted-foreground">Estimated 13th month pay</h2>
              <p className="mt-1 text-display leading-11 font-medium">
                {showSkeleton
                  ? <SkeletonText className="w-40" />
                  : noEstimate
                    ? <span className="text-muted-foreground" aria-label="No estimate">–</span>
                    : <span className="money money-display total-rule inline-block">{formatCurrency(thirteenthMonthPay, currency)}</span>}
              </p>
              {showSkeleton ? (
                <p className="mt-3"><SkeletonText className="w-48" /></p>
              ) : !noEstimate && (
                <>
                  <p className="mt-3 text-ink-2"><span className="money">{formatCurrency(totalIncluded, currency)}</span> basic salary, divided by 12</p>
                  <p className="text-meta text-muted-foreground">
                    {monthsWithIncome === 0
                      ? 'No records are counted yet'
                      : `From the ${monthsWithIncome} ${monthsWithIncome === 1 ? 'month' : 'months'} with counted records${shownYear === CURRENT_YEAR ? ' so far' : ''}`}
                  </p>
                </>
              )}
            </section>
            <Pd851Checklist rows={checklist} />
          </div>

          <section className="min-w-0 overflow-hidden rounded-xl border border-border bg-card" aria-label={`Income in ${shownYear}`}>
            <CardHeading
              className="px-4 py-3 md:px-6 md:pt-5"
              title={`Income in ${shownYear}`}
              note={hasRecords ? `${includedCount} of ${transactions.length} records count as basic salary` : 'Pick the records that count as basic salary'}
            >
              {hasRecords && (
                <span className="flex gap-1">
                  {choices.map(({ label, choice, disabled }) => {
                    const on = active?.label === label
                    return (
                      <Button key={label} size="sm" variant={on ? 'outline' : 'ghost'} aria-pressed={on} disabled={disabled} onClick={() => void updateIncluded(choice)}>
                        {on && <Check />}{label}
                      </Button>
                    )
                  })}
                </span>
              )}
            </CardHeading>
            {hasRecords && !salaryFlagsUnavailable && salaryCategoryIds.size === 0 && (
              <p className="px-4 pb-3 text-meta text-muted-foreground md:px-6">
                No category counts as salary yet. Turn on "Counts as salary" on one in{' '}
                <Link to="/categories" className="font-medium text-primary hover:underline">Categories</Link>.
              </p>
            )}

            {showSkeleton ? (
              <div aria-busy="true" aria-label="Loading income records">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className={rowClass}><SkeletonText className="w-40" /><span className="ml-auto"><SkeletonText className="w-20" /></span></div>
                ))}
              </div>
            ) : unread ? (
              <p className="border-t border-border px-4 py-8 text-center text-sm text-muted-foreground md:px-6">
                {offline ? 'Not available offline' : `Couldn't load your ${year} income`}
              </p>
            ) : transactions.length === 0 && !anyIncomeLoading && anyIncomeEver.length === 0 ? (
              <EmptyState icon={TrendingUp} title="Nothing recorded yet" bare />
            ) : transactions.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title={`No income in ${year}`}
                bare
                action={year > CURRENT_YEAR - YEAR_OPTIONS.length + 1
                  ? <Button variant="outline" onClick={() => handleYearChange(String(year - 1))}>Try {year - 1}</Button>
                  : undefined}
              />
            ) : (
              byMonth.map(([key, txs]) => {
                const monthName = MONTH_NAMES[Number(key.slice(5, 7)) - 1]
                const allOn = monthAllChecked(txs)
                const checkbox = 'size-4.5 shrink-0 accent-primary'
                return (
                  <section key={key} aria-label={monthName}>
                    <label className="flex min-h-9 items-center gap-3 border-t border-border bg-background px-4 md:gap-4 md:px-6">
                      <input
                        type="checkbox"
                        className={checkbox}
                        aria-label={`Every record in ${monthName}`}
                        checked={allOn}
                        ref={(box) => { if (box) box.indeterminate = !allOn && monthSomeChecked(txs) }}
                        disabled={picksUnavailable}
                        onChange={() => toggleMonth(txs)}
                      />
                      <h3 className="flex-1 text-meta font-medium">{monthName}</h3>
                      <span className="text-meta text-ink-2"><span className="money">{formatCurrency(monthIncludedTotal(txs), currency)}</span> counted</span>
                    </label>
                    {txs.map((tx) => {
                      const isOn = effectiveIncluded.has(tx.id)
                      return (
                        <label key={tx.id} className={cn(rowClass, 'cursor-pointer transition-colors hover:bg-background')}>
                          <input type="checkbox" className={checkbox} checked={isOn} disabled={picksUnavailable} onChange={() => toggleTx(tx.id)} />
                          <span className="money min-w-14 shrink-0 text-meta whitespace-nowrap text-muted-foreground">{formatDate(tx.date)}</span>
                          <span className={cn('min-w-0 flex-1 truncate', !isOn && 'text-muted-foreground')}>{tx.description || 'No description'}</span>
                          <span className="w-24 shrink-0 truncate text-meta text-muted-foreground max-md:hidden">{tx.category?.name}</span>
                          <span className={cn('money shrink-0 text-right md:w-28', !isOn && 'text-muted-foreground')}>{formatCurrency(txAmt(tx), currency)}</span>
                        </label>
                      )
                    })}
                  </section>
                )
              })
            )}
          </section>
        </div>
      </RefreshingRegion>
    </div>
  )
}
