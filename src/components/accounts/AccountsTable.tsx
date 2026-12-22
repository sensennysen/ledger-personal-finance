import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, GripVertical, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { ACCOUNT_ICONS } from '@/constants/accounts'
import { formatShare, type AssetRow, type LiabilityRow, type NextPayment } from '@/lib/accountsOverview'
import { MINUS } from '@/lib/netSign'
import { afterScheduledLabel } from '@/lib/scheduledBalances'
import { utilizationMeterTone } from '@/lib/utilizationTone'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { ACCOUNT_TYPE_LABELS, type Account, type AccountType } from '@/types'
import { Button } from '@/components/ui/button'
import { IconTile } from '@/components/ui/category-icon'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Meter, type MeterTone } from '@/components/ui/meter'
import { SkeletonText } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'

type Row = AssetRow | LiabilityRow
const isLiabilityRow = (row: Row): row is LiabilityRow => 'owed' in row

/** One heading's rows: everything when `type` is null, or one account type when the user groups by it. */
export interface AccountGroup {
  type: AccountType | null
  rows: Row[]
}

/** What dragging and the arrows do: whole types when grouped, accounts otherwise. */
export interface ArrangeHandlers {
  /** The key being dragged and the one under it: an account id, or a type. */
  dragged: string | null
  target: string | null
  onDragStart: (key: string) => void
  onDragOver: (key: string) => void
  onDrop: (key: string) => void
  onDragEnd: () => void
  onMove: (key: string, direction: -1 | 1, siblings: string[]) => void
  setRef: (key: string) => (node: HTMLElement | null) => void
}

interface AccountsTableProps {
  title: string
  liabilities: boolean
  groups: AccountGroup[]
  total: number
  currency: string
  /** What rows dated after today already added to each stored balance (LED-251). */
  scheduled: ReadonlyMap<string, number>
  arrange: ArrangeHandlers | null
  arrangeBy: 'account' | 'type'
  onPay: (account: Account) => void
  onEdit: (account: Account) => void
  onDelete: (account: Account) => void
}

interface Progress {
  pct: number
  tone: MeterTone
  text: string
  label: string
}

function progressOf(row: Row): Progress | null {
  const { name } = row.account
  if (!isLiabilityRow(row)) {
    return row.sharePct === null ? null : { pct: row.sharePct, tone: 'fine', text: formatShare(row.sharePct), label: `${name}: ${formatShare(row.sharePct)} of assets` }
  }
  if (row.utilizationPct !== null) {
    const used = `${Math.round(row.utilizationPct)}% of limit`
    return { pct: row.utilizationPct, tone: utilizationMeterTone(row.utilizationPct, row.account.utilization_target_pct ?? 30), text: used, label: `${name}: ${used} used` }
  }
  if (row.loanProgress) {
    const { pct, paidInstallments, totalInstallments } = row.loanProgress
    const paid = `${paidInstallments} of ${totalInstallments} paid`
    return { pct, tone: 'fine', text: paid, label: `${name}: ${paid}` }
  }
  return null
}

function NextPaymentCell({ payment, currency }: { payment: NextPayment | null; currency: string }) {
  if (!payment) return <span className="text-muted-foreground">Nothing due</span>
  return (
    <>
      <span className="money">{formatCurrency(payment.amount, currency)}</span>{' '}
      {payment.days < 0
        ? <span className="font-medium text-expense">{-payment.days} {payment.days === -1 ? 'day' : 'days'} overdue</span>
        : <span className="text-muted-foreground">{formatDate(payment.date)}</span>}
    </>
  )
}

function phoneDetail(row: Row): string {
  const excluded = row.excluded ? 'not in totals' : null
  if (!isLiabilityRow(row)) return [ACCOUNT_TYPE_LABELS[row.account.type], excluded].filter(Boolean).join(', ')
  const { nextPayment } = row
  const due = nextPayment && (nextPayment.days < 0 ? `${-nextPayment.days} ${nextPayment.days === -1 ? 'day' : 'days'} overdue` : `due ${formatDate(nextPayment.date)}`)
  return [progressOf(row)?.text ?? ACCOUNT_TYPE_LABELS[row.account.type], due, excluded].filter(Boolean).join(', ')
}

/** Assets or liabilities as one table (LED-366): each balance once, and what a debt asks for next in its own row. */
export function AccountsTable({ title, liabilities, groups, total, currency, scheduled, arrange, arrangeBy, onPay, onEdit, onDelete }: AccountsTableProps) {
  const navigate = useNavigate()
  const totalText = `${liabilities && total > 0 ? MINUS : ''}${formatCurrency(total, currency)}`
  const types = groups.flatMap((group) => group.type ?? [])

  const dragProps = (key: string) => arrange ? {
    ref: arrange.setRef(key),
    draggable: true,
    onDragStart: () => arrange.onDragStart(key),
    onDragEnter: () => arrange.onDragOver(key),
    onDragOver: (event: React.DragEvent) => { event.preventDefault(); arrange.onDragOver(key) },
    onDrop: (event: React.DragEvent) => { event.preventDefault(); arrange.onDrop(key) },
    onDragEnd: arrange.onDragEnd,
  } : {}
  const dragClass = (key: string) => arrange
    ? cn('reorder-motion cursor-grab', arrange.dragged === key && 'is-dragging', arrange.target === key && 'is-drop-target')
    : ''

  const arrows = (key: string, name: string, siblings: string[]) => arrange && (
    <span className="inline-flex items-center">
      <GripVertical className="mr-1 size-4 text-muted-foreground max-md:hidden" aria-hidden />
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} up`} disabled={siblings[0] === key} onClick={() => arrange.onMove(key, -1, siblings)}><ArrowUp /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} down`} disabled={siblings.at(-1) === key} onClick={() => arrange.onMove(key, 1, siblings)}><ArrowDown /></Button>
    </span>
  )

  const balance = (row: Row) => {
    const { account } = row
    const owed = isLiabilityRow(row)
    const amount = owed ? row.owed : row.balance
    const converted = owed ? row.convertedOwed : row.converted
    const sign = owed && amount > 0 ? MINUS : ''
    const later = afterScheduledLabel(scheduled.get(account.id) ?? 0, account.currency, formatCurrency)
    return (
      <>
        <span className={cn('money block whitespace-nowrap', !owed && amount < 0 && 'text-expense')}>{sign}{formatCurrency(amount, account.currency)}</span>
        {converted !== null && <span className="money block text-xs whitespace-nowrap text-muted-foreground">≈ {sign}{formatCurrency(converted, currency)}</span>}
        {later && <span className="block text-xs text-muted-foreground">{later}</span>}
      </>
    )
  }

  const menu = (account: Account) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="relative z-10" aria-label={`More for ${account.name}`} />}>
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onEdit(account)}><Pencil />Edit</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => onDelete(account)}><Trash2 />Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const nameButton = (account: Account) => (
    <button
      type="button"
      onClick={() => navigate(`/accounts/${account.id}`)}
      disabled={!!arrange}
      className="block max-w-full truncate text-left font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset disabled:after:hidden max-md:font-normal"
    >
      {account.name}
    </button>
  )

  const foreign = (account: Account, excluded: boolean): ReactNode =>
    account.currency !== currency && (
      <span className="block text-xs text-muted-foreground">{account.currency}{excluded && ', no rate, so not in totals'}</span>
    )

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card pt-4 md:pt-6">
      <div className="flex items-baseline justify-between gap-3 px-4 pb-2 md:px-6 md:pb-3">
        <h2 className="text-title font-medium">{title}</h2>
        <span className="money font-medium md:hidden">{totalText}</span>
      </div>

      <div className="hidden md:block">
        <Table aria-label={title} className="table-fixed">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Account</TableHead>
              <TableHead className="w-[18%]">{liabilities ? 'Next payment' : 'Type'}</TableHead>
              <TableHead className="w-[23%] max-lg:hidden">{liabilities ? 'Progress' : 'Share'}</TableHead>
              <TableHead className="w-[16%] text-right">Balance</TableHead>
              <TableHead className="w-40"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          {groups.map((group) => {
            const ids = group.rows.map((row) => row.account.id)
            return (
              <TableBody key={group.type ?? 'all'} {...(group.type && arrangeBy === 'type' ? dragProps(group.type) : {})} className={cn(group.type && arrangeBy === 'type' && dragClass(group.type), '[&_tr:last-child]:border-b [&:last-of-type_tr:last-child]:border-b-0')}>
                {group.type && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={arrange ? 4 : 5} className="h-9 text-xs font-medium text-muted-foreground max-lg:hidden">{ACCOUNT_TYPE_LABELS[group.type]}</TableCell>
                    <TableCell colSpan={arrange ? 3 : 4} className="h-9 text-xs font-medium text-muted-foreground lg:hidden">{ACCOUNT_TYPE_LABELS[group.type]}</TableCell>
                    {arrange && <TableCell className="h-9 text-right">{arrows(group.type, ACCOUNT_TYPE_LABELS[group.type], types)}</TableCell>}
                  </TableRow>
                )}
                {group.rows.map((row) => {
                  const { account } = row
                  const Icon = ACCOUNT_ICONS[account.type]
                  const progress = progressOf(row)
                  const byAccount = arrangeBy === 'account'
                  return (
                    <TableRow key={account.id} {...(byAccount ? dragProps(account.id) : {})} className={cn('relative', byAccount && dragClass(account.id))}>
                      <TableCell className="h-13">
                        <span className="flex min-w-0 items-center gap-3">
                          <IconTile><Icon /></IconTile>
                          <span className="min-w-0">
                            {nameButton(account)}
                            {foreign(account, row.excluded)}
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="truncate text-ink-2">
                        {isLiabilityRow(row) ? <NextPaymentCell payment={row.nextPayment} currency={account.currency} /> : ACCOUNT_TYPE_LABELS[account.type]}
                      </TableCell>
                      <TableCell className="max-lg:hidden">
                        {progress && (
                          <span className="flex items-center gap-3">
                            <Meter value={progress.pct} tone={progress.tone} label={progress.label} />
                            <span aria-hidden className={cn('shrink-0 text-right text-meta text-ink-2', liabilities ? 'min-w-20' : 'money w-9')}>{progress.text}</span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">{balance(row)}</TableCell>
                      <TableCell>
                        <span className="flex items-center justify-end gap-1">
                          {arrange ? (byAccount && arrows(account.id, account.name, ids)) : (
                            <>
                              {liabilities && (
                                <Button variant="outline" size="sm" className="relative z-10" aria-label={`${account.type === 'loan' ? 'Repay' : 'Pay'} ${account.name}`} onClick={() => onPay(account)}>
                                  {account.type === 'loan' ? 'Repay' : 'Pay'}
                                </Button>
                              )}
                              {menu(account)}
                            </>
                          )}
                        </span>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            )
          })}
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell />
              <TableCell className="max-lg:hidden" />
              <TableCell className="money text-right">{totalText}</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <div className="px-4 pb-2 md:hidden">
        {groups.map((group) => (
          <div key={group.type ?? 'all'}>
            {group.type && (
              <div className="flex min-h-11 items-center justify-between border-b border-border text-xs font-medium text-muted-foreground">
                {ACCOUNT_TYPE_LABELS[group.type]}
                {arrange && arrows(group.type, ACCOUNT_TYPE_LABELS[group.type], types)}
              </div>
            )}
            <ul className="divide-y divide-border">
              {group.rows.map((row) => {
                const { account } = row
                const Icon = ACCOUNT_ICONS[account.type]
                return (
                  <li key={account.id} className="relative flex min-h-15 items-center gap-3 py-2">
                    <IconTile><Icon /></IconTile>
                    <div className="min-w-0 flex-1">
                      {nameButton(account)}
                      <p className={cn('truncate text-meta text-muted-foreground', isLiabilityRow(row) && (row.nextPayment?.days ?? 0) < 0 && 'text-expense')}>{phoneDetail(row)}</p>
                    </div>
                    {arrange && arrangeBy === 'account'
                      ? arrows(account.id, account.name, group.rows.map((item) => item.account.id))
                      : <div className="text-right">{balance(row)}</div>}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

export function AccountsTableSkeleton({ title, rows }: { title: string; rows: number }) {
  return (
    <section className="rounded-xl border border-border bg-card pt-4 md:pt-6">
      <h2 className="px-4 pb-2 text-title font-medium md:px-6 md:pb-3">{title}</h2>
      <ul className="divide-y divide-border border-t border-border">
        {Array.from({ length: rows }, (_, index) => (
          <li key={index} className="flex h-15 items-center gap-3 px-4 md:h-13 md:px-6">
            <span className="size-8 rounded-sm bg-muted" />
            <SkeletonText className="w-32" />
            <span className="flex-1" />
            <SkeletonText className="w-24" />
          </li>
        ))}
      </ul>
    </section>
  )
}
