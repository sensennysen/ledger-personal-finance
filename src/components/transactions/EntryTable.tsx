import { memo, type ReactNode, type Ref } from 'react'
import { Clock, Paperclip } from 'lucide-react'
import { CategoryIcon, IconTile } from '@/components/ui/category-icon'
import { SkeletonText } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TRANSACTION_TYPE_ICON } from '@/constants/accounts'
import { inferTransactionKind } from '@/components/transactions/transactionKinds'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { transactionNeedsReview } from '@/hooks/useTransactions.helpers'
import { countsYet } from '@/lib/countsYet'
import { entryAmountClass } from '@/lib/entryAmount'
import { formatNet } from '@/lib/formatNet'
import { amountDisplay, dayLabel } from '@/lib/transactionWindow'
import { cn, formatCurrency, formatDate, formatNumber, getLocalDateString } from '@/lib/utils'
import type { Transaction } from '@/types'

/** Money moving between two of the user's accounts: a transfer, or an expense that pays a card or a loan. */
function movesTo(tx: Transaction): boolean {
  return tx.type === 'transfer' || tx.to_account_id != null
}

/** What an entry is for, in words: its category, or the kind of payment when it has none of its own. */
function entryCategory(tx: Transaction, withSubcategory = true): string {
  const kind = inferTransactionKind(tx.type, tx.to_account_id, tx.to_account?.type)
  if (kind === 'card-payment') return 'Card payment'
  if (kind === 'loan-repayment') return 'Loan repayment'
  if (tx.type === 'transfer') return 'Transfer'
  return [tx.category?.name ?? 'Uncategorized', withSubcategory && tx.subcategory?.name].filter(Boolean).join(' · ')
}

/** Inside an account the other side of a transfer is what matters: "From Everyday Checking". */
function otherSide(tx: Transaction, accountId: string): string {
  return tx.to_account_id === accountId ? `From ${tx.account?.name ?? 'another account'}` : `To ${tx.to_account?.name ?? 'another account'}`
}

function entryAccounts(tx: Transaction): string {
  return movesTo(tx) ? `${tx.account?.name ?? ''} → ${tx.to_account?.name ?? ''}` : (tx.account?.name ?? '')
}

function entryNote(tx: Transaction, today: string): string | null {
  if (!countsYet(tx.date, today)) return 'scheduled'
  return tx.is_recurring ? tx.recurrence_interval : null
}

function Queued() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-warning">
      <Clock className="size-3.5" aria-hidden />Not synced yet
    </span>
  )
}

function Amount({ tx, accountId }: { tx: Transaction; accountId?: string }) {
  const { sign, value, currency } = amountDisplay(tx, accountId)
  // Green is for income only: money arriving from another of the user's accounts is ink, with its sign.
  const color = accountId && tx.type === 'transfer' ? 'text-foreground' : entryAmountClass(tx.type)
  return <span className={cn('money whitespace-nowrap', color)}>{sign}{formatCurrency(value, currency)}</span>
}

const ROW_BUTTON =
  'text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset'

interface RowProps {
  tx: Transaction
  today: string
  onOpen?: (tx: Transaction) => void
  /** Set while entries are being selected: the whole row toggles it. */
  selected?: boolean
  onToggle?: (id: string) => void
  accountId?: string
  /** What a loan repayment paid, purchase by purchase (LED-361). */
  covers?: string
}

function RowName({ tx, onOpen, onToggle, selected, className }: Pick<RowProps, 'tx' | 'onOpen' | 'onToggle' | 'selected'> & { className?: string }) {
  if (onToggle) {
    return (
      <button type="button" aria-pressed={!!selected} onClick={() => onToggle(tx.id)} className={cn('truncate', ROW_BUTTON, className)}>
        <span className="sr-only">Select </span>{tx.description}
      </button>
    )
  }
  return onOpen
    ? <button type="button" onClick={() => onOpen(tx)} className={cn('truncate', ROW_BUTTON, className)}>{tx.description}</button>
    : <span className={cn('truncate', className)}>{tx.description}</span>
}

/** The row's own button carries the state for screen readers; the box shows it. */
function SelectBox({ selected }: { selected?: boolean }) {
  return <input type="checkbox" checked={!!selected} readOnly tabIndex={-1} aria-hidden className="pointer-events-none block size-4 accent-primary" />
}

const DeskRow = memo(function DeskRow({
  tx, today, onOpen, selected, onToggle, accountId, covers, repeatedDate, showAccount, roomy, narrow,
}: RowProps & { repeatedDate: boolean; showAccount: boolean; roomy: boolean; narrow: boolean }) {
  const note = entryNote(tx, today)
  const Icon = TRANSACTION_TYPE_ICON[tx.type]
  const under = covers ?? (tx.tags?.length ? tx.tags.map((tag) => `#${tag}`).join(' ') : null)
  return (
    <TableRow className="relative" data-state={selected ? 'selected' : undefined}>
      {onToggle && <TableCell><SelectBox selected={selected} /></TableCell>}
      <TableCell className="money text-meta whitespace-nowrap text-ink-2">
        <time dateTime={tx.date} className={cn(repeatedDate && 'sr-only')}>{formatDate(tx.date)}</time>
      </TableCell>
      <TableCell>
        <span className="flex min-w-0 items-center gap-3">
          {roomy && <IconTile><CategoryIcon icon={tx.category?.icon} fallback={<Icon className="size-4" />} /></IconTile>}
          <span className="min-w-0 flex-1">
            <span className={cn('flex min-w-0 items-baseline gap-x-2', narrow && 'flex-wrap py-1')}>
              <RowName tx={tx} onOpen={onOpen} onToggle={onToggle} selected={selected} className={cn('min-w-0', narrow && 'whitespace-normal')} />
              {note && <span className="shrink-0 text-xs text-muted-foreground">{note}</span>}
              {transactionNeedsReview(tx) && <span className="shrink-0 text-xs text-warning">Needs review</span>}
              {tx.receipt_url && <Paperclip role="img" aria-label="Has receipt" className="size-3.5 shrink-0 self-center text-muted-foreground" />}
              {tx.queued && <Queued />}
              {!roomy && covers && <span className="min-w-0 truncate text-xs text-muted-foreground" title={covers}>{covers}</span>}
            </span>
            {roomy && under && <span className="block truncate text-xs text-muted-foreground">{under}</span>}
          </span>
        </span>
      </TableCell>
      <TableCell className="truncate text-ink-2">{accountId && movesTo(tx) ? otherSide(tx, accountId) : entryCategory(tx, !narrow)}</TableCell>
      {showAccount && <TableCell className="truncate text-ink-2 max-lg:hidden">{entryAccounts(tx)}</TableCell>}
      <TableCell className="text-right"><Amount tx={tx} accountId={accountId} /></TableCell>
    </TableRow>
  )
})

const PhoneRow = memo(function PhoneRow({
  tx, today, onOpen, selected, onToggle, accountId, covers, showDate, tile,
}: RowProps & { showDate: boolean; tile: boolean }) {
  const note = entryNote(tx, today)
  const Icon = TRANSACTION_TYPE_ICON[tx.type]
  const moves = movesTo(tx)
  const meta = [
    showDate ? formatDate(tx.date) : null,
    accountId
      ? moves ? otherSide(tx, accountId) : (tx.subcategory?.name ?? tx.category?.name ?? 'Uncategorized')
      : tile
        ? moves ? entryAccounts(tx) : `${tx.subcategory?.name ?? tx.category?.name ?? 'Uncategorized'}, ${tx.account?.name ?? ''}`
        : moves ? entryCategory(tx) : (tx.category?.name ?? 'Uncategorized'),
    note,
    tx.tags?.length ? `#${tx.tags[0]}${tx.tags.length > 1 ? ` +${tx.tags.length - 1}` : ''}` : null,
  ].filter(Boolean).join(', ')
  return (
    <li className="group/row relative flex min-h-15 items-center gap-3 px-4 data-[state=selected]:bg-accent" data-state={selected ? 'selected' : undefined}>
      {onToggle && <SelectBox selected={selected} />}
      {tile && <IconTile className="size-9"><CategoryIcon icon={tx.category?.icon} fallback={<Icon className="size-4" />} /></IconTile>}
      <div className="flex min-h-15 min-w-0 flex-1 items-center gap-3 border-t border-border py-2 group-first/row:border-t-0">
        <div className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <RowName tx={tx} onOpen={onOpen} onToggle={onToggle} selected={selected} className="min-w-0" />
            {tx.receipt_url && <Paperclip role="img" aria-label="Has receipt" className="size-3.5 shrink-0 text-muted-foreground" />}
          </span>
          <p className="flex min-w-0 items-center gap-1.5 text-meta text-muted-foreground">
            {transactionNeedsReview(tx) && <span className="shrink-0 text-warning">Needs review</span>}
            {tx.queued ? <Queued /> : <span className="truncate">{meta}</span>}
          </p>
          {covers && <p className="line-clamp-2 text-xs text-muted-foreground">{covers}</p>}
        </div>
        <Amount tx={tx} accountId={accountId} />
      </div>
    </li>
  )
})

export interface EntryTableFooter {
  /** "Total", or the month the rows are from. */
  label: string
  count: string
  /** What the net is made of; only where the Account column leaves room for it. */
  detail?: string
  net: string
  /** The double rule belongs under a final total. */
  final?: boolean
}

/** Days in list order; `entries` arrive sorted by date. */
function byDay(entries: Transaction[]): { date: string; items: Transaction[] }[] {
  const days: { date: string; items: Transaction[] }[] = []
  for (const tx of entries) {
    const last = days[days.length - 1]
    if (last?.date === tx.date) last.items.push(tx)
    else days.push({ date: tx.date, items: [tx] })
  }
  return days
}

/**
 * Entries as a ledger page (LED-365, LED-367): one line each on desktop with the date written once per day, two
 * lines on phones. Home, Activity, the account pages and the side panels all draw their entries with it.
 */
export function EntryTable({
  entries,
  onOpen,
  label,
  className,
  accountId,
  showAccount = false,
  narrow = false,
  density = 'default',
  days = false,
  dayNets,
  dateEveryRow = false,
  selection,
  covers,
  footer,
  more,
}: {
  entries: Transaction[]
  onOpen?: (tx: Transaction) => void
  label: string
  className?: string
  /** Set on an account's own page: amounts and directions read from that account's side. */
  accountId?: string
  showAccount?: boolean
  /** For a side panel: the description gets the room the other columns can spare. */
  narrow?: boolean
  density?: 'default' | 'compact' | 'comfortable'
  /** Phones: a heading per day and an icon beside each entry, for full lists. */
  days?: boolean
  /** Each day's net, whole days even when the list is cut short: adds a line per day on desktop. */
  dayNets?: Map<string, Record<string, number>>
  /** For a list that is not in date order. */
  dateEveryRow?: boolean
  selection?: { ids: Set<string>; onToggle: (id: string) => void }
  covers?: Map<string, string>
  footer?: EntryTableFooter
  /** The end of a list that loads as it scrolls. */
  more?: ReactNode
}) {
  const today = getLocalDateString()
  const phone = useMediaQuery('(max-width: 767px)')
  const heading = (date: string) => dayLabel(date, today, { short: formatDate, full: formatDate })
  const rowProps = (tx: Transaction): RowProps => ({
    tx, today, onOpen, accountId,
    covers: covers?.get(tx.id),
    onToggle: selection?.onToggle,
    selected: selection?.ids.has(tx.id),
  })

  if (phone) {
    if (!days || dateEveryRow) {
      return (
        <div className={className}>
          <ul aria-label={label}>
            {entries.map((tx) => <PhoneRow key={tx.id} {...rowProps(tx)} showDate tile={days} />)}
          </ul>
          {more}
        </div>
      )
    }
    return (
      <div className={className}>
        {byDay(entries).map(({ date, items }) => (
          <section key={date} aria-label={heading(date)} className="pt-4 last:pb-2">
            <div className="flex justify-between gap-3 px-4 text-meta text-muted-foreground">
              <h2 className="font-medium">{heading(date)}</h2>
              {dayNets && <span className="money">{formatNet(dayNets.get(date) ?? {})}</span>}
            </div>
            <ul>{items.map((tx) => <PhoneRow key={tx.id} {...rowProps(tx)} showDate={false} tile />)}</ul>
          </section>
        ))}
        {more}
      </div>
    )
  }

  // Room for the longest date in the list, which is at one end of it: "Dec 22", "2026-12-22" or "Dec 22, 2025".
  const longestDate = Math.max(0, ...[entries.at(0), entries.at(-1)].map((tx) => (tx ? formatDate(tx.date).length : 0)))
  const dateWidth = longestDate > 10 ? 'w-32' : longestDate > 6 || !narrow ? 'w-28' : 'w-22'
  const columns = 4 + (selection ? 1 : 0) + (showAccount ? 1 : 0)
  return (
    <div className={className}>
      <Table
        aria-label={label}
        className={cn('table-fixed', density === 'compact' && '[&_tbody_td]:h-10', density === 'comfortable' && '[&_tbody_td]:h-13')}
      >
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {selection && <TableHead className="w-14"><span className="sr-only">Selected</span></TableHead>}
            <TableHead className={dateWidth}>Date</TableHead>
            <TableHead>Description</TableHead>
            <TableHead className={showAccount ? 'w-[30%] lg:w-[22%]' : narrow ? 'w-[25%]' : 'w-[32%]'}>Category</TableHead>
            {showAccount && <TableHead className="w-[25%] max-lg:hidden">Account</TableHead>}
            <TableHead className={cn('text-right', narrow ? 'w-32' : 'w-40')}>Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((tx, index) => {
            const repeated = index > 0 && entries[index - 1].date === tx.date
            const row = (
              <DeskRow
                key={tx.id}
                {...rowProps(tx)}
                repeatedDate={!dateEveryRow && (repeated || !!dayNets)}
                showAccount={showAccount}
                roomy={density === 'comfortable'}
                narrow={narrow}
              />
            )
            if (!dayNets || dateEveryRow || repeated) return row
            return [
              <TableRow key={tx.date} className="bg-background text-meta text-ink-2 [&_td]:h-9!">
                <TableCell colSpan={columns}>
                  <span className="flex justify-between gap-4 font-medium">
                    <span>{heading(tx.date)}</span>
                    <span className="money">{formatNet(dayNets.get(tx.date) ?? {})}</span>
                  </span>
                </TableCell>
              </TableRow>,
              row,
            ]
          })}
        </TableBody>
        {footer && (
          <TableFooter>
            <TableRow>
              {selection && <TableCell />}
              <TableCell>{footer.label}</TableCell>
              <TableCell>{footer.count}</TableCell>
              <TableCell />
              {showAccount && <TableCell className="truncate font-normal! text-ink-2 max-lg:hidden">{footer.detail}</TableCell>}
              <TableCell className="text-right whitespace-nowrap">
                <span className={cn('money inline-block', footer.final && 'total-rule')}>{footer.net}</span>
              </TableCell>
            </TableRow>
          </TableFooter>
        )}
      </Table>
      {more}
    </div>
  )
}

/** Under a list that loads as it scrolls; nothing once every row is shown. */
export function EntryWindowFooter({ rendered, total, sentinelRef }: { rendered: number; total: number; sentinelRef: Ref<HTMLDivElement> }) {
  if (rendered >= total) return null
  return (
    <div ref={sentinelRef} className="border-t border-border py-3 text-center text-xs text-muted-foreground" aria-live="polite">
      Showing {formatNumber(rendered)} of {formatNumber(total)}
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
