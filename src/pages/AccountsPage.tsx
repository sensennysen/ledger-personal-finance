import { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { Check, GripVertical, LayoutList, List, Plus, SlidersHorizontal, Wallet } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useNotify } from '@/contexts/notificationState'
import { useCycle } from '@/contexts/cycleState'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { converterTo, ratesAsOfLabel } from '@/lib/exchangeRates'
import { useAccounts } from '@/hooks/useAccounts'
import { useLoanPurchases } from '@/hooks/useLoanPurchases'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { usePreferences } from '@/hooks/usePreferences'
import { useFlipReorder } from '@/hooks/useFlipReorder'
import { useTransactions } from '@/hooks/useTransactions'
import { supabase } from '@/lib/supabase'
import { ACCOUNT_TYPE_LABELS, type Account, type AccountType } from '@/types'
import { formatCurrency, getCurrentCycleMonthKey, getCustomMonthRange, getLocalDateString } from '@/lib/utils'
import { scheduledByAccount } from '@/lib/scheduledBalances'
import { dashboardComparisons } from '@/lib/dashboardComparison'
import { MINUS, signPrefix } from '@/lib/netSign'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { SkeletonText } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'
import { deleteAccountNote } from '@/lib/accountDeletion'
import { resolveLoadState } from '@/lib/loadState'
import { AccountForm, type AccountFormValues } from '@/components/accounts/AccountForm'
import { AccountsTable, AccountsTableSkeleton, type AccountGroup, type ArrangeHandlers } from '@/components/accounts/AccountsTable'
import { balanceAfterEdit } from '@/lib/accountAdjustment'
import { normalizeCreditCardBalanceForStorage } from '@/lib/creditCards'
import { buildAccountsOverview, isLiability } from '@/lib/accountsOverview'
import type { AppLayoutContext } from '@/components/layout/AppLayout'
import { PageActions, PageNote, PhoneActions } from '@/components/layout/PageActions'

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

export default function AccountsPage() {
  const { user, profile, refreshProfile } = useAuth()
  const { accounts, loading, error, errorDetail, refetch, createAccount, updateAccountWithAdjustment, deleteAccount, updateAccountOrder } = useAccounts()
  const loadState = resolveLoadState({ loading, error, hasData: accounts.length > 0 })
  const { prefs, set: setPref } = usePreferences()
  const { startDay } = useCycle()
  const notify = useNotify()
  const wide = useMediaQuery('(min-width: 768px)')
  // The first setup step links here as ?add=1, straight to the form.
  const [searchParams, setSearchParams] = useSearchParams()
  const [createOpen, setCreateOpen] = useState(() => searchParams.get('add') === '1')
  useEffect(() => {
    if (searchParams.has('add')) setSearchParams((params) => { params.delete('add'); return params }, { replace: true })
  }, [searchParams, setSearchParams])
  const [editAccount, setEditAccount] = useState<Account | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<FormErrorValue>(null)
  const [formError, setFormError] = useState<FormErrorValue>(null)
  const [dragged, setDragged] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [groupOrderOverride, setGroupOrderOverride] = useState<AccountType[] | null>(null)
  const [rearrangeMode, setRearrangeMode] = useState(false)
  const grouped = prefs.accView === 'grouped'

  const closeDelete = () => { setDeleteTarget(null); setDeleteError(null) }
  // A refusal stays in the dialog: closing on it looked like the account had been deleted.
  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError(null)
    const { error: failure, errorDetail: detail } = await deleteAccount(deleteTarget.id)
    setDeleting(false)
    if (failure) setDeleteError({ message: failure, detail: detail ?? null })
    else closeDelete()
  }

  const { openAddTransactionModal } = useOutletContext<AppLayoutContext>()
  const { purchases: loanPurchases, allocations: loanAllocations, error: loansError, refetch: refetchLoans } = useLoanPurchases()
  const defaultCurrency = profile?.default_currency ?? 'USD'
  const { table: rateTable } = useExchangeRates()
  const convertToDefault = useMemo(() => converterTo(rateTable, defaultCurrency), [rateTable, defaultCurrency])
  const overview = buildAccountsOverview(
    accounts,
    defaultCurrency,
    { purchases: loanPurchases, allocations: loanAllocations },
    new Date(),
    convertToDefault,
  )
  const today = getLocalDateString()
  const cycleKey = getCurrentCycleMonthKey(startDay)
  const cycleStart = getCustomMonthRange(cycleKey, startDay).start
  // From the cycle's start on: how net worth moved, and the rows dated after today, which the stored
  // balances already hold and each row names beside its balance (LED-251).
  const { transactions: cycleRows, loading: rowsLoading, error: rowsError, refetch: refetchRows } = useTransactions({ startDate: cycleStart })
  const scheduled = useMemo(() => scheduledByAccount(accounts, cycleRows, today), [accounts, cycleRows, today])
  const change = useMemo(
    () => dashboardComparisons(cycleRows, cycleKey, startDay, today, defaultCurrency, rateTable).netWorthChange,
    [cycleRows, cycleKey, startDay, today, defaultCurrency, rateTable],
  )
  const ratesAsOf = ratesAsOfLabel(rateTable)
  const defaultGroupOrder = useMemo(() => Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[], [])
  const accountGroupOrder = useMemo(() => {
    const valid = new Set(defaultGroupOrder)
    const source = groupOrderOverride ?? profile?.account_group_order
    const parsed = Array.isArray(source)
      ? source.filter((type): type is AccountType => valid.has(type as AccountType))
      : []
    return [...parsed, ...defaultGroupOrder.filter((type) => !parsed.includes(type))]
  }, [defaultGroupOrder, groupOrderOverride, profile?.account_group_order])
  const groupedAccounts = useMemo(() => {
    const groups = new Map<AccountType, Account[]>()
    for (const account of accounts) {
      const group = groups.get(account.type) ?? []
      group.push(account)
      groups.set(account.type, group)
    }
    const orderedTypes = [
      ...accountGroupOrder.filter((type) => groups.has(type)),
      ...defaultGroupOrder.filter((type) => groups.has(type) && !accountGroupOrder.includes(type)),
    ]
    return orderedTypes.map((type) => [type, groups.get(type)!] as const)
  }, [accountGroupOrder, accounts, defaultGroupOrder])
  const flatAccountIds = useMemo(() => accounts.map((account) => account.id), [accounts])
  const visibleGroupTypes = useMemo(() => groupedAccounts.map(([type]) => type), [groupedAccounts])
  const setAccountRef = useFlipReorder(flatAccountIds, !grouped)
  const setGroupRef = useFlipReorder(visibleGroupTypes, grouped)

  const reorderGroup = (fromType: AccountType, toType: AccountType) => {
    const base = groupedAccounts.map(([type]) => type)
    const from = base.indexOf(fromType)
    const to = base.indexOf(toType)
    if (from < 0 || to < 0 || from === to) return
    const next = [...base]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    const order = [
      ...next,
      ...defaultGroupOrder.filter((type) => !next.includes(type)),
    ]
    setGroupOrderOverride(order)
    if (!user || !navigator.onLine) return
    supabase
      .from('profiles')
      .update({ account_group_order: order })
      .eq('id', user.id)
      .then(async ({ error }) => {
        if (!error) {
          await refreshProfile()
          setGroupOrderOverride(null)
        }
      })
  }

  const saveAccountOrder = async (next: string[]) => {
    const { error: orderError } = await updateAccountOrder(next)
    if (orderError) notify({ severity: 'failure', title: "Couldn't change the order", body: orderError })
  }

  const reorderAccount = (fromId: string, toId: string) => {
    const base = accounts.map((account) => account.id)
    const from = base.indexOf(fromId)
    const to = base.indexOf(toId)
    if (from < 0 || to < 0 || from === to) return
    const next = [...base]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    void saveAccountOrder(next)
  }

  // Arrows swap with the neighbour in the same column, not in the whole list.
  const moveAccount = (id: string, direction: -1 | 1, columnIds: string[]) => {
    const neighbour = columnIds[columnIds.indexOf(id) + direction]
    if (!neighbour) return
    const next = accounts.map((account) => account.id)
    const from = next.indexOf(id)
    const to = next.indexOf(neighbour)
    next[from] = neighbour
    next[to] = id
    void saveAccountOrder(next)
  }

  const moveGroup = (type: AccountType, direction: -1 | 1, columnTypes: AccountType[]) => {
    const target = columnTypes[columnTypes.indexOf(type) + direction]
    if (target) reorderGroup(type, target)
  }

  const handleCreate = async (values: AccountFormValues) => {
    const { error, errorDetail } = await createAccount({ ...normalizeCreditCardBalanceForStorage(values), is_active: true, icon: null })
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    setCreateOpen(false)
  }

  const handleEdit = async (values: AccountFormValues) => {
    if (!editAccount) return
    const { error, errorDetail } = await updateAccountWithAdjustment(editAccount.id, { ...values, balance: balanceAfterEdit(editAccount, values) }, editAccount.balance)
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    setEditAccount(null)
  }

  const endDrag = () => {
    setDragged(null)
    setDropTarget(null)
  }
  const arrange: ArrangeHandlers | null = rearrangeMode ? {
    dragged,
    target: dropTarget,
    onDragStart: (key) => { setDragged(key); setDropTarget(null) },
    onDragOver: (key) => { if (dragged && dragged !== key) setDropTarget(key) },
    onDrop: (key) => {
      if (dragged) {
        if (grouped) reorderGroup(dragged as AccountType, key as AccountType)
        else reorderAccount(dragged, key)
      }
      endDrag()
    },
    onDragEnd: endDrag,
    onMove: (key, direction, siblings) => grouped
      ? moveGroup(key as AccountType, direction, siblings as AccountType[])
      : moveAccount(key, direction, siblings),
    // The table and the phone list render the same accounts; only one of them is on screen.
    setRef: (key) => grouped ? setGroupRef(key as AccountType) : setAccountRef(key),
  } : null

  const groupsOf = (liabilities: boolean): AccountGroup[] => {
    const rows = new Map([...overview.assets, ...overview.liabilities].map((row) => [row.account.id, row]))
    const rowsOf = (list: readonly Account[]) => list.flatMap((account) => rows.get(account.id) ?? [])
    if (!grouped) {
      const all = rowsOf(accounts.filter((account) => isLiability(account) === liabilities))
      return all.length > 0 ? [{ type: null, rows: all }] : []
    }
    return groupedAccounts
      .filter(([type]) => isLiability({ type }) === liabilities)
      .map(([type, list]) => ({ type, rows: rowsOf(list) }))
  }

  const cards = overview.liabilities.filter((row) => row.account.type === 'credit_card').length
  const loans = overview.liabilities.length - cards
  const currencies = [...new Set(accounts.map((account) => account.currency))]
  const table = (liabilities: boolean) => {
    const groups = groupsOf(liabilities)
    return groups.length > 0 && (
      <AccountsTable
        title={liabilities ? 'Liabilities' : 'Assets'}
        liabilities={liabilities}
        groups={groups}
        total={liabilities ? overview.totals.liabilities : overview.totals.assets}
        currency={defaultCurrency}
        scheduled={scheduled}
        arrange={arrange}
        arrangeBy={grouped ? 'type' : 'account'}
        onPay={(account) => openAddTransactionModal(account.type === 'loan' ? 'loan-repayment' : 'card-payment', { targetAccountId: account.id })}
        onEdit={setEditAccount}
        onDelete={setDeleteTarget}
      />
    )
  }

  const viewMenu = accounts.length > 0 && (rearrangeMode ? (
    <Button variant="outline" onClick={() => { setRearrangeMode(false); endDrag() }}><Check />Done</Button>
  ) : (
    <DropdownMenu>
      <DropdownMenuTrigger render={wide ? <Button variant="outline" /> : <Button variant="ghost" size="icon" aria-label="View" />}>
        <SlidersHorizontal />{wide && 'View'}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setPref('accView', grouped ? 'flat' : 'grouped')}>
          {grouped ? <List /> : <LayoutList />}
          {grouped ? 'Assets and liabilities only' : 'Group by type'}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setRearrangeMode(true)}>
          <GripVertical />
          {grouped ? 'Rearrange types' : 'Rearrange accounts'}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ))

  return (
    <div className="page-shell space-y-4 pb-4 md:space-y-5 md:pb-8">
      <PageActions desktopOnly>
        {viewMenu}
        <Button onClick={() => setCreateOpen(true)}><Plus />Add account</Button>
      </PageActions>
      <PhoneActions>
        {viewMenu}
        <Button variant="ghost" size="icon" aria-label="Add account" onClick={() => setCreateOpen(true)}><Plus /></Button>
      </PhoneActions>
      {accounts.length > 0 && (
        <PageNote>
          {plural(accounts.length, 'account')}, {currencies.length === 1 ? `all in ${currencies[0]}` : `in ${plural(currencies.length, 'currency', 'currencies')}`}
        </PageNote>
      )}

      {loadState === 'stale-error' && (
        <InlineLoadError message="Couldn't refresh your accounts. Showing what was last loaded." onRetry={() => void refetch()} />
      )}
      {loadState === 'error' ? (
        <ErrorState title="Couldn't load your accounts" description={error} detail={errorDetail} onRetry={() => void refetch()} />
      ) : loading ? (
        <div className="space-y-4 md:space-y-5" aria-busy="true" aria-label="Loading accounts">
          <div className="grid gap-6 rounded-xl border border-border bg-card p-4 md:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr] md:p-6">
            {['Net worth', 'Assets', 'Liabilities'].map((label, index) => (
              <div key={label} className={index > 0 ? 'max-md:hidden' : undefined}>
                <p className="text-meta text-muted-foreground">{label}</p>
                <p className="mt-1 text-figure leading-8"><SkeletonText className="w-40" /></p>
                <p className="mt-2 text-meta"><SkeletonText className="w-24" /></p>
              </div>
            ))}
          </div>
          <AccountsTableSkeleton title="Assets" rows={4} />
          <AccountsTableSkeleton title="Liabilities" rows={2} />
        </div>
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No accounts yet"
          description="Add the accounts you pay from and into, and Ledger keeps each balance"
          action={<Button onClick={() => setCreateOpen(true)}><Plus />Add account</Button>}
        />
      ) : (
        <>
          {/* Phones show each side's total beside its own heading instead. */}
          <section aria-label="Totals" className="grid gap-6 rounded-xl border border-border bg-card p-4 md:grid-cols-3 lg:grid-cols-[2fr_1fr_1fr] md:p-6">
            <div>
              <p className="text-meta text-muted-foreground">Net worth</p>
              <p className="money money-display total-rule mt-1 inline-block text-figure leading-8 font-medium">{formatCurrency(overview.totals.netWorth, defaultCurrency)}</p>
              {!rowsError && (
                <p className="mt-2 text-meta text-ink-2">
                  {rowsLoading ? <SkeletonText className="w-28" /> : Math.abs(change) < 0.005 ? 'No change this cycle' : <><span className="money">{signPrefix(change)}{formatCurrency(Math.abs(change), defaultCurrency)}</span> this cycle</>}
                </p>
              )}
            </div>
            <div className="max-md:hidden">
              <p className="text-meta text-muted-foreground">Assets</p>
              <p className="money money-display mt-1 text-figure leading-8 font-medium whitespace-nowrap">{formatCurrency(overview.totals.assets, defaultCurrency)}</p>
              <p className="mt-1 text-meta text-ink-2">{plural(overview.assets.length, 'account')}</p>
            </div>
            <div className="max-md:hidden">
              <p className="text-meta text-muted-foreground">Liabilities</p>
              <p className="money money-display mt-1 text-figure leading-8 font-medium whitespace-nowrap">{overview.totals.liabilities > 0 ? MINUS : ''}{formatCurrency(overview.totals.liabilities, defaultCurrency)}</p>
              <p className="mt-1 text-meta text-ink-2">
                {[cards > 0 && plural(cards, 'card'), loans > 0 && plural(loans, 'loan')].filter(Boolean).join(', ') || 'Nothing owed'}
              </p>
            </div>
          </section>

          {rowsError && (
            <InlineLoadError message="Couldn't load this cycle's entries, so the change and scheduled amounts are missing." onRetry={() => void refetchRows()} />
          )}
          {loansError && (
            <InlineLoadError message="Couldn't load loan progress and due dates." onRetry={() => void refetchLoans()} />
          )}
          {table(false)}
          {table(true)}
          {overview.convertedCurrencies.length > 0 && (
            <p className="text-meta text-muted-foreground">
              Totals in {defaultCurrency}. {overview.convertedCurrencies.join(', ')} converted
              {ratesAsOf ? ` at rates as of ${ratesAsOf}` : ''}.{' '}
              <Link to="/settings#exchange-rates" className="font-medium text-primary hover:underline">Exchange rates</Link>
            </p>
          )}
          {overview.excludedCurrencies.length > 0 && (
            <p className="text-meta text-muted-foreground">
              Totals leave out {overview.excludedCurrencies.join(', ')}, which has no exchange rate.{' '}
              <Link to="/settings#exchange-rates" className="font-medium text-primary hover:underline">Add a rate</Link>
            </p>
          )}
        </>
      )}

      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) setFormError(null) }}>
        <DialogContent className="max-h-[calc(var(--vv-height,100dvh)-0.75rem)] overflow-y-auto sm:max-h-[90vh]">
          <DialogHeader><DialogTitle>Add account</DialogTitle></DialogHeader>
          <FormError error={formError} />
          <AccountForm onSubmit={handleCreate} onClose={() => { setCreateOpen(false); setFormError(null) }} defaultValues={{ currency: defaultCurrency }} />
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      <Dialog open={!!editAccount} onOpenChange={(o) => { if (!o) { setEditAccount(null); setFormError(null) } }}>
        <DialogContent className="max-h-[calc(var(--vv-height,100dvh)-0.75rem)] overflow-y-auto sm:max-h-[90vh]">
          <DialogHeader><DialogTitle>Edit account</DialogTitle></DialogHeader>
          <FormError error={formError} />
          {editAccount && (
            <AccountForm
              account={editAccount}
              onSubmit={handleEdit}
              onClose={() => setEditAccount(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog (kept outside dropdown so it doesn't unmount) */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o && !deleting) closeDelete() }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete account?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteAccountNote(deleteTarget)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FormError error={deleteError} className="mt-0 px-0" />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>
              {deleting ? 'Deleting…' : 'Delete'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
