import { useState } from 'react'
import { Bookmark, Check, Pencil, Scissors, Trash2 } from 'lucide-react'
import { formatCurrency, formatDate, getLocalDateString } from '@/lib/utils'
import { countsYet } from '@/lib/countsYet'
import { Button } from '@/components/ui/button'
import { useBudgets } from '@/hooks/useBudgets'
import { useCycle } from '@/contexts/cycleState'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { monthKeyOf } from '@/lib/monthJump'
import { getBudgetCycleRange } from '@/lib/budgetCycle'
import { EntryAmount } from '@/components/ui/entry-amount'
import { Meter } from '@/components/ui/meter'
import { budgetForEntry, entryBudgetImpact } from '@/lib/budgetImpact'
import { isPendingReceiptReference, resolveReceiptUrl } from '@/lib/receiptUrls'
import type { Transaction } from '@/types'
import { transactionNeedsReview } from '@/hooks/useTransactions.helpers'

export function EntryDetail({
  transaction,
  onEdit,
  onDelete,
  onSplit,
  onSaveTemplate,
  onMarkReviewed,
}: {
  transaction: Transaction
  onEdit?: () => void
  onDelete?: () => void
  onSplit?: () => void
  onSaveTemplate?: () => void
  onMarkReviewed?: () => void
}) {
  const accountName = transaction.account?.name ?? 'Account'
  const tags = transaction.tags ?? []
  const interval = transaction.recurrence_interval
  // Everything the phone row no longer shows lives here (M-07).
  const scheduled = !countsYet(transaction.date, getLocalDateString())
  const needsReview = transactionNeedsReview(transaction)
  const status = scheduled || transaction.queued || needsReview ? (
    <span className="inline-flex flex-col items-end">
      {scheduled && <span>Scheduled, counts from {formatDate(transaction.date)}</span>}
      {transaction.queued && <span className="text-warning">Not synced yet</span>}
      {needsReview && <span>Needs review</span>}
    </span>
  ) : null
  const fee = transaction.transfer_fee ?? 0
  const rows: [string, React.ReactNode][] = [
    ['Date', formatDate(transaction.date)],
    ['Category', transaction.category?.name ?? 'Uncategorized'],
    ...(transaction.subcategory
      ? [['Subcategory', transaction.subcategory.name] as [string, React.ReactNode]]
      : []),
    transaction.to_account
      ? ['From', accountName]
      : ['Account', accountName],
    ...(transaction.to_account ? [['To', transaction.to_account.name] as [string, React.ReactNode]] : []),
    ...(transaction.is_recurring && interval
      ? [[
          'Repeats',
          `${interval.charAt(0).toUpperCase()}${interval.slice(1)}${
            transaction.recurrence_end_date
              ? ` until ${formatDate(transaction.recurrence_end_date)}`
              : ''
          }`,
        ] as [string, React.ReactNode]]
      : []),
    ...(status ? [['Status', status] as [string, React.ReactNode]] : []),
    ...(fee > 0
      ? [['Transfer fee', formatCurrency(fee, transaction.currency)] as [string, React.ReactNode]]
      : []),
    ...(tags.length > 0
      ? [[
          'Tags',
          <span className="inline-flex flex-wrap justify-end gap-1">
            {tags.map((tag) => (
              <span key={tag} className="rounded-xs bg-muted px-2 py-0.5 text-xs text-ink-2">
                #{tag}
              </span>
            ))}
          </span>,
        ] as [string, React.ReactNode]]
      : []),
    ...(transaction.notes ? [['Note', transaction.notes] as [string, React.ReactNode]] : []),
  ]

  return (
    <div className="space-y-5">
      <div>
        <p className="break-words text-ink-2">{transaction.description}</p>
        <EntryAmount
          type={transaction.type}
          amount={transaction.amount}
          currency={transaction.currency}
          className="money-display mt-1 block text-figure leading-9 font-medium"
        />
      </div>
      <dl className="divide-y divide-border border-y border-border">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-4 justify-between py-3 text-sm">
            <dt className="text-muted-foreground shrink-0">{label}</dt>
            <dd className="text-right break-words min-w-0">{value}</dd>
          </div>
        ))}
        {transaction.receipt_url && (
          <div className="flex gap-4 justify-between py-3 text-sm">
            <dt className="text-muted-foreground shrink-0">Receipt</dt>
            <dd className="text-right min-w-0">
              <ReceiptLink value={transaction.receipt_url} />
            </dd>
          </div>
        )}
      </dl>
      {transaction.type === 'expense' && transaction.category_id && (
        <BudgetImpactBar transaction={transaction} />
      )}
      {(onEdit || onSplit || onDelete || onSaveTemplate || onMarkReviewed) && (
        <div className="space-y-2">
          {onMarkReviewed && <Button variant="secondary" className="w-full" onClick={onMarkReviewed}><Check />Mark reviewed</Button>}
          {onEdit && (
            <Button className="w-full" onClick={onEdit}>
              <Pencil />
              Edit entry
            </Button>
          )}
          {(onSplit || onDelete) && (
            <div className="grid grid-cols-2 gap-2">
              {onSplit && (
                <Button variant="outline" onClick={onSplit}>
                  <Scissors />
                  Split
                </Button>
              )}
              {onDelete && (
                <Button
                  variant="outline"
                  className={onSplit ? 'text-destructive' : 'col-span-2 text-destructive'}
                  onClick={onDelete}
                >
                  <Trash2 />
                  Delete
                </Button>
              )}
            </div>
          )}
          {onSaveTemplate && (
            <Button variant="ghost" className="w-full" onClick={onSaveTemplate}>
              <Bookmark />
              Save as template
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function ReceiptLink({ value }: { value: string }) {
  const [state, setState] = useState<'idle' | 'opening' | 'failed'>('idle')
  if (isPendingReceiptReference(value)) {
    return <span className="text-muted-foreground">Uploads when you're back online</span>
  }
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        className="rounded-xs font-medium text-primary underline-offset-2 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none hover:underline disabled:cursor-not-allowed disabled:text-disabled-foreground disabled:no-underline"
        disabled={state === 'opening'}
        onClick={async () => {
          setState('opening')
          const url = await resolveReceiptUrl(value)
          if (url) {
            window.open(url, '_blank', 'noopener,noreferrer')
            setState('idle')
          } else {
            setState('failed')
          }
        }}
      >
        {state === 'opening' ? 'Opening…' : 'View receipt'}
      </button>
      {state === 'failed' && (
        <span role="alert" className="text-xs text-expense">
          Couldn't open the receipt. Try again
        </span>
      )}
    </span>
  )
}

/** This entry's share of its category bar for the cycle it falls in. */
function BudgetImpactBar({ transaction }: { transaction: Transaction }) {
  const { startDay } = useCycle()
  const month = monthKeyOf(transaction.date, startDay)
  const { budgets } = useBudgets({ selectedMonth: month, startDay })
  const { table: rates } = useExchangeRates()
  const budget = budgetForEntry(budgets, transaction)
  const impact = budget
    ? entryBudgetImpact(transaction, budget, getBudgetCycleRange(budget.period, month, startDay), rates)
    : null
  if (!budget || !impact) return null

  const over = impact.spent > impact.allowance
  return (
    <div className="space-y-2 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate">{budget.name}</p>
        <p className="money shrink-0 text-meta text-ink-2">
          {formatCurrency(impact.spent, impact.currency)} of {formatCurrency(impact.allowance, impact.currency)}
        </p>
      </div>
      <Meter
        value={(impact.spent / impact.allowance) * 100}
        tone={over ? 'over' : 'fine'}
        label={`${formatCurrency(impact.spent, impact.currency)} spent against a ${formatCurrency(impact.allowance, impact.currency)} budget`}
      />
      <p className="text-meta text-muted-foreground">
        This entry is {formatCurrency(impact.entry, impact.currency)} of it
        {over && <span className="text-expense">, {formatCurrency(impact.spent - impact.allowance, impact.currency)} over budget</span>}
      </p>
    </div>
  )
}
