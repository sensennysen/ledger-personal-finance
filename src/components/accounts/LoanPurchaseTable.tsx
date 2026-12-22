import { useState } from 'react'
import { ArrowDownWideNarrow, MoreVertical, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  formatMonthYear,
  matchPurchases,
  paidInstallments,
  purchaseEndDate,
  sortPurchases,
  splitPurchases,
  type PurchaseSort,
} from '@/lib/loanOverview'
import { formatCurrency } from '@/lib/utils'
import type { LoanPaymentAllocation, LoanPurchase } from '@/types'

const SORT_LABELS: Record<PurchaseSort, string> = {
  ends: 'Ends soonest',
  remaining: 'Most remaining',
  newest: 'Newest first',
}

/** Below this many purchases the list is read at a glance, so search and sort stay away. */
const TOOLS_FROM = 6

/** Category, and the rate only when there is one: "0% monthly" says nothing. */
function purchaseMeta(purchase: LoanPurchase) {
  return [
    purchase.category?.name,
    purchase.monthly_interest_rate > 0 ? `${purchase.monthly_interest_rate}% a month` : null,
  ].filter(Boolean).join(' · ')
}

/** A loan's purchases, one row each: what is still being paid first, paid-off ones folded away (LED-359). */
export function LoanPurchaseTable({ purchases, allocations, currency, titleId, compact = false, canAdd, onAdd, onSelect, onEdit, onRemove }: {
  /** At least one purchase; the tracker draws the empty state. */
  purchases: LoanPurchase[]
  allocations: LoanPaymentAllocation[]
  currency: string
  titleId: string
  /** Phones: two-line rows, and the row's actions live in its sheet (LED-362). */
  compact?: boolean
  canAdd: boolean
  onAdd: () => void
  /** Opens the purchase's detail sheet. */
  onSelect: (purchase: LoanPurchase) => void
  onEdit: (purchase: LoanPurchase) => void
  onRemove: (purchase: LoanPurchase) => void
}) {
  const [chosenView, setView] = useState<'active' | 'paid'>('active')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<PurchaseSort>('ends')

  const all = splitPurchases(purchases)
  const hasPaidOff = all.paidOff.length > 0
  const view = hasPaidOff ? chosenView : 'active'
  const showTools = purchases.length >= TOOLS_FROM
  const matched = splitPurchases(matchPurchases(purchases, showTools ? query : ''))
  const searching = showTools && query.trim() !== ''
  // Paid-off purchases read latest first; the sorts are about what is left to pay.
  const rows = view === 'active' ? sortPurchases(matched.active, sort) : sortPurchases(matched.paidOff).reverse()
  const total = view === 'active' ? all.active.length : all.paidOff.length
  const elsewhere = view === 'active' ? matched.paidOff.length : matched.active.length
  const money = (amount: number) => formatCurrency(amount, currency)

  const actions = (purchase: LoanPurchase) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-8 text-muted-foreground" />}>
        <MoreVertical className="size-4" />
        <span className="sr-only">Actions for {purchase.name}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onEdit(purchase)}><Pencil /> Edit purchase</DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => onRemove(purchase)}><Trash2 /> Remove purchase</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const addButton = compact ? (
    <Button variant="secondary" size="icon" className="size-11" disabled={!canAdd} onClick={onAdd} aria-label="Add purchase"><Plus className="size-4" /></Button>
  ) : (
    <Button variant="secondary" className="h-9" disabled={!canAdd} onClick={onAdd}><Plus className="size-3.5" />Add purchase</Button>
  )
  const sortMenu = showTools && view === 'active' && (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', className: `${compact ? 'h-11 px-2 text-meta' : 'h-9 px-3'} gap-1.5 text-muted-foreground` })} aria-label={`Sorted by ${SORT_LABELS[sort].toLowerCase()}; change sort`}>
        <ArrowDownWideNarrow className="size-3.5" />{SORT_LABELS[sort]}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup value={sort} onValueChange={(value) => setSort(value as PurchaseSort)}>
          {(Object.keys(SORT_LABELS) as PurchaseSort[]).map((option) => (
            <DropdownMenuRadioItem key={option} value={option} closeOnClick>{SORT_LABELS[option]}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  const lastNext = (purchase: LoanPurchase, paid: number) => view === 'active' && paid === purchase.term_months - 1

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className={`flex flex-wrap items-center gap-2 px-4 ${compact ? 'pt-2 pb-3' : 'py-3'}`}>
        <h2 id={titleId} className="mr-auto text-sm font-semibold">Purchases</h2>
        {compact && <>{sortMenu}{addButton}</>}
        {compact && (hasPaidOff || showTools) && <span className="basis-full" aria-hidden />}
        {hasPaidOff && (
          <Tabs value={view} onValueChange={(value) => setView(value as typeof view)}>
            <TabsList className={compact ? undefined : 'group-data-horizontal/tabs:h-9'} aria-label="Purchase status">
              <TabsTrigger value="active" className="px-3 whitespace-nowrap">Active <span className="money text-xs font-normal">{all.active.length}</span></TabsTrigger>
              <TabsTrigger value="paid" className="px-3 whitespace-nowrap">Paid off <span className="money text-xs font-normal">{all.paidOff.length}</span></TabsTrigger>
            </TabsList>
          </Tabs>
        )}
        {showTools && (
          <>
            <div className={compact ? 'relative order-last w-full' : 'relative w-48'}>
              <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search purchases" aria-label="Search purchases" className={compact ? 'pl-8' : 'h-9 pl-8'} />
            </div>
            {!compact && sortMenu}
          </>
        )}
        {!compact && addButton}
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-border px-4 py-8 text-sm text-muted-foreground">
          {searching ? (
            <>
              <p>No {view === 'active' ? 'active' : 'paid-off'} purchase matches “{query.trim()}”</p>
              {elsewhere > 0 ? (
                <Button variant="outline" size="sm" onClick={() => setView(view === 'active' ? 'paid' : 'active')}>
                  Show {elsewhere} {view === 'active' ? 'paid off' : 'active'}
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setQuery('')}>Clear search</Button>
              )}
            </>
          ) : (
            <p>Every purchase is paid off</p>
          )}
        </div>
      ) : compact ? (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((purchase) => {
            const paid = paidInstallments(purchase, allocations)
            return (
              <li key={purchase.id}>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => onSelect(purchase)}
                  className="flex min-h-14 w-full flex-col justify-center gap-1 px-4 py-2 text-left hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate font-medium">{purchase.name}</span>
                    <span className="money shrink-0">{money(view === 'active' ? purchase.monthly_installment : purchase.total_payable)}</span>
                  </span>
                  <span className="flex items-center gap-2.5 text-xs text-muted-foreground">
                    <span className="h-1 w-12 shrink-0 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <span className="block h-full bg-primary" style={{ width: `${(paid / purchase.term_months) * 100}%` }} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      {paid} of {purchase.term_months} · {lastNext(purchase, paid) ? <span className="text-primary">last payment next</span> : `${view === 'active' ? 'ends' : 'last due'} ${formatMonthYear(purchaseEndDate(purchase))}`}
                    </span>
                    {view === 'active' && <span className="shrink-0"><span className="money">{money(purchase.remaining_balance ?? purchase.total_payable)}</span> left</span>}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-2xl border-t border-border text-sm">
            <caption className="sr-only">{view === 'active' ? `Active purchases, ${SORT_LABELS[sort].toLowerCase()}` : 'Paid-off purchases, latest first'}</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-2.5">Purchase</th>
                <th scope="col" className="w-52 px-4 py-2.5">Installments</th>
                <th scope="col" className="px-4 py-2.5 text-right">Monthly</th>
                <th scope="col" className="px-4 py-2.5 text-right">{view === 'active' ? 'Remaining' : 'Paid'}</th>
                <th scope="col" className="w-40 px-4 py-2.5">{view === 'active' ? 'Ends' : 'Last due'}</th>
                <th scope="col" className="w-12 px-2 py-2.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((purchase) => {
                const paid = paidInstallments(purchase, allocations)
                const meta = purchaseMeta(purchase)
                return (
                  <tr
                    key={purchase.id}
                    // The name is the row's button; a click elsewhere goes through it, so the sheet hands focus back there.
                    onClick={(event) => event.currentTarget.querySelector('button')?.click()}
                    className="cursor-pointer border-b border-border last:border-b-0 hover:bg-surface-hover"
                  >
                    <th scope="row" className="max-w-64 px-4 py-2.5 text-left font-medium">
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={(event) => { event.stopPropagation(); event.currentTarget.focus(); onSelect(purchase) }}
                        className="block max-w-full truncate rounded-sm text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        {purchase.name}
                      </button>
                      {meta && <span className="block truncate text-xs font-normal text-muted-foreground">{meta}</span>}
                    </th>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <Progress value={(paid / purchase.term_months) * 100} className="flex-1" aria-label={`${purchase.name}: ${paid} of ${purchase.term_months} installments paid`} />
                        <span className="money w-12 shrink-0 text-right text-xs text-muted-foreground">{paid}/{purchase.term_months}</span>
                      </div>
                    </td>
                    <td className="money px-4 py-2.5 text-right">{money(purchase.monthly_installment)}</td>
                    <td className="money px-4 py-2.5 text-right">{money(view === 'active' ? purchase.remaining_balance ?? purchase.total_payable : purchase.total_payable)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {formatMonthYear(purchaseEndDate(purchase))}
                      {lastNext(purchase, paid) && <span className="block text-xs text-primary">Last payment next</span>}
                    </td>
                    {/* The menu is a portal, but its clicks still bubble here in React: keep them from opening the sheet. */}
                    <td className="px-2 py-2.5 text-right" onClick={(event) => event.stopPropagation()}>{actions(purchase)}</td>
                  </tr>
                )
              })}
            </tbody>
            {rows.length > 1 && (
              <tfoot>
                <tr className="border-t border-border text-muted-foreground">
                  <td className="px-4 py-2.5" colSpan={2}>
                    {searching ? `${rows.length} of ${total}` : total} {view === 'active' ? 'active' : 'paid off'}
                  </td>
                  <td className="money px-4 py-2.5 text-right text-foreground">{view === 'active' && money(matched.monthlyTotal)}</td>
                  <td className="money px-4 py-2.5 text-right text-foreground">{money(view === 'active' ? matched.remainingTotal : matched.paidOffTotal)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {view === 'active' && hasPaidOff && !searching && (
        <button
          type="button"
          onClick={() => setView('paid')}
          // On a phone "Show" stays beside the text: the quick-add button floats over the right edge.
          className={`flex min-h-11 w-full items-center gap-3 border-t border-border bg-muted/50 px-4 text-left text-meta text-muted-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring ${compact ? '' : 'justify-between'}`}
        >
          <span>{all.paidOff.length} paid off · <span className="money">{money(all.paidOffTotal)}</span> repaid</span>
          <span className="font-medium text-primary">Show</span>
        </button>
      )}
    </div>
  )
}
