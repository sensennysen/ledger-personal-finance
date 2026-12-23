import { useState } from 'react'
import { Columns3, FileBarChart2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CardHeading } from '@/components/ui/card-heading'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { EntryAmount } from '@/components/ui/entry-amount'
import { SkeletonText } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { countsYet } from '@/lib/countsYet'
import { REPORT_COLUMNS, toggleColumn, type ReportColumn } from '@/lib/reportColumns'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import type { Transaction } from '@/types'

const FIRST_ROWS = 10
const STEP = 60
const RIGHT = new Set<ReportColumn>(['amount', 'balance'])

function category(tx: Transaction): string {
  return tx.category?.name ?? (tx.type === 'transfer' ? 'Transfer' : 'Uncategorized')
}

/** The report's entries, in the same columns both exports carry. */
export function ReportTable({ transactions, balances, columns, onColumnsChange, loading, today, emptyTitle, onPreviousPeriod }: {
  /** Newest first. */
  transactions: Transaction[]
  /** The account's balance after each entry. */
  balances: Map<string, number>
  columns: Set<ReportColumn>
  onColumnsChange: (columns: Set<ReportColumn>) => void
  loading: boolean
  today: string
  emptyTitle: string
  /** Omitted when nothing has ever been recorded. */
  onPreviousPeriod?: () => void
}) {
  const [limit, setLimit] = useState(FIRST_ROWS)
  const visible = REPORT_COLUMNS.filter((column) => columns.has(column.key))
  // With only the phone's own columns, a long description shortens so a long date or amount never pushes the amount off screen.
  const yields = visible.length <= 3
  const cell = (tx: Transaction, key: ReportColumn) => {
    switch (key) {
      case 'date':
        return <><span className="money text-meta whitespace-nowrap text-ink-2">{formatDate(tx.date)}</span>{!countsYet(tx.date, today) && <span className="block text-xs text-muted-foreground">scheduled</span>}</>
      case 'description':
        return <><span className="block max-w-80 truncate">{tx.description}</span>{!columns.has('category') && <span className="block truncate text-meta text-muted-foreground">{category(tx)}</span>}</>
      case 'category':
        return <span className={tx.category ? 'text-ink-2' : 'text-muted-foreground'}>{category(tx)}</span>
      case 'account':
        return <span className="text-ink-2">{tx.account?.name ?? '–'}{tx.to_account && ` → ${tx.to_account.name}`}</span>
      case 'type':
        return <span className="text-ink-2 capitalize">{tx.type}</span>
      case 'amount':
        return <EntryAmount type={tx.type} amount={tx.amount} currency={tx.currency} />
      case 'balance':
        return <span className="money whitespace-nowrap text-ink-2">{balances.has(tx.id) ? formatCurrency(balances.get(tx.id)!, tx.account?.currency ?? tx.currency) : '–'}</span>
    }
  }
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <CardHeading title="Transactions" className="px-4 pt-4 pb-2 md:px-6 md:pt-5">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}><Columns3 />Columns</DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            {REPORT_COLUMNS.filter((column) => !column.required).map((column) => (
              <DropdownMenuCheckboxItem key={column.key} checked={columns.has(column.key)} onCheckedChange={() => onColumnsChange(toggleColumn(columns, column.key))}>{column.label}</DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeading>
      {!loading && transactions.length === 0 ? (
        <EmptyState icon={FileBarChart2} title={emptyTitle} bare action={onPreviousPeriod && <Button variant="outline" onClick={onPreviousPeriod}>Try the period before</Button>} />
      ) : (
        <Table aria-label="Transactions" aria-busy={loading || undefined}>
          <TableHeader>
            <TableRow className="hover:bg-transparent">{visible.map((column) => <TableHead key={column.key} className={cn(RIGHT.has(column.key) && 'text-right')}>{column.label}</TableHead>)}</TableRow>
          </TableHeader>
          <TableBody>
            {loading
              ? Array.from({ length: 6 }, (_, row) => <TableRow key={row}>{visible.map((column) => <TableCell key={column.key} className={cn(RIGHT.has(column.key) && 'text-right')}><SkeletonText className="w-20" /></TableCell>)}</TableRow>)
              : transactions.slice(0, limit).map((tx) => <TableRow key={tx.id}>{visible.map((column) => <TableCell key={column.key} className={cn(RIGHT.has(column.key) && 'text-right', column.key === 'description' && yields && 'max-md:w-full max-md:max-w-0')}>{cell(tx, column.key)}</TableCell>)}</TableRow>)}
          </TableBody>
        </Table>
      )}
      {!loading && transactions.length > limit && (
        <div className="border-t border-border px-4 py-2 md:px-6">
          <Button variant="link" className="px-0" onClick={() => setLimit((count) => count + STEP)}>
            {transactions.length - limit <= STEP ? `Show all ${transactions.length}` : `Show ${STEP} more of ${transactions.length}`}
          </Button>
        </div>
      )}
    </section>
  )
}
