import { Clock } from 'lucide-react'
import { EntryAmount } from '@/components/ui/entry-amount'
import { SkeletonText } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { countsYet } from '@/lib/countsYet'
import { inferTransactionKind } from '@/components/transactions/transactionKinds'
import { cn, formatDate, getLocalDateString } from '@/lib/utils'
import type { Transaction } from '@/types'

/** What an entry is for, in words: its category, or the kind of payment when it has none of its own. */
function entryCategory(tx: Transaction, withSubcategory = true): string {
  const kind = inferTransactionKind(tx.type, tx.to_account_id, tx.to_account?.type)
  if (kind === 'card-payment') return 'Card payment'
  if (kind === 'loan-repayment') return 'Loan repayment'
  if (tx.type === 'transfer') return 'Transfer'
  return [tx.category?.name ?? 'Uncategorized', withSubcategory ? tx.subcategory?.name : null].filter(Boolean).join(' · ')
}

function entryNote(tx: Transaction, today: string): string | null {
  if (!countsYet(tx.date, today)) return 'scheduled'
  return tx.is_recurring ? tx.recurrence_interval : null
}

const Queued = () => (
  <span className="ml-2 inline-flex items-center gap-1 text-xs text-warning">
    <Clock className="size-3.5" aria-hidden />Not synced yet
  </span>
)

const ROW_BUTTON =
  'text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset'

/**
 * Entries as a ledger page (LED-365): one line each on desktop with the date written once per day, two lines on
 * phones. Used where a card or panel shows a short list; Activity has its own windowed list.
 */
export function EntryTable({
  entries,
  onOpen,
  label,
  className,
}: {
  entries: Transaction[]
  onOpen?: (tx: Transaction) => void
  label: string
  className?: string
}) {
  const today = getLocalDateString()
  return (
    <div className={className}>
      <div className="hidden md:block">
        <Table aria-label={label} className="table-fixed">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-24">Date</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-[34%]">Category</TableHead>
              <TableHead className="w-36 text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((tx, index) => {
              const repeated = index > 0 && entries[index - 1].date === tx.date
              const note = entryNote(tx, today)
              return (
                <TableRow key={tx.id} className="relative">
                  <TableCell className="money text-meta whitespace-nowrap text-ink-2">
                    <time dateTime={tx.date} className={cn(repeated && 'sr-only')}>{formatDate(tx.date)}</time>
                  </TableCell>
                  <TableCell>
                    <span className="flex min-w-0 items-baseline gap-2">
                      {onOpen ? (
                        <button type="button" onClick={() => onOpen(tx)} className={cn('min-w-0 truncate', ROW_BUTTON)}>{tx.description}</button>
                      ) : (
                        <span className="truncate">{tx.description}</span>
                      )}
                      {note && <span className="shrink-0 text-xs text-muted-foreground">{note}</span>}
                      {tx.queued && <Queued />}
                    </span>
                  </TableCell>
                  <TableCell className="truncate text-ink-2">{entryCategory(tx)}</TableCell>
                  <TableCell className="text-right"><EntryAmount type={tx.type} amount={tx.amount} currency={tx.currency} /></TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      <ul className="divide-y divide-border md:hidden">
        {entries.map((tx) => {
          const note = entryNote(tx, today)
          return (
            <li key={tx.id} className="relative flex min-h-15 items-center gap-3 px-4">
              <div className="min-w-0 flex-1 py-2">
                {onOpen ? (
                  <button type="button" onClick={() => onOpen(tx)} className={cn('block w-full truncate', ROW_BUTTON)}>{tx.description}</button>
                ) : (
                  <p className="truncate">{tx.description}</p>
                )}
                <p className="truncate text-meta text-muted-foreground">
                  {[formatDate(tx.date), entryCategory(tx, false), note].filter(Boolean).join(', ')}
                  {tx.queued && <Queued />}
                </p>
              </div>
              <EntryAmount type={tx.type} amount={tx.amount} currency={tx.currency} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function EntryTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <ul className="divide-y divide-border" aria-busy="true">
      {Array.from({ length: rows }, (_, index) => (
        <li key={index} className="flex h-15 items-center gap-6 px-4 md:h-11 md:px-6">
          <SkeletonText className="hidden w-12 md:inline-block" />
          <SkeletonText className="w-40" />
          <span className="flex-1" />
          <SkeletonText className="w-20" />
        </li>
      ))}
    </ul>
  )
}
