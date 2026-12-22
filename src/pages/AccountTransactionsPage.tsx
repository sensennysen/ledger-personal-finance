import { lazy, Suspense, useState, useMemo, useCallback, useEffect } from 'react'
import { useParams, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, Download, Ellipsis, Pencil, Plus, Upload } from 'lucide-react'
import { useAccounts } from '@/hooks/useAccounts'
import { useTransactions } from '@/hooks/useTransactions'
import { useLoanPurchases } from '@/hooks/useLoanPurchases'
import { useCategories } from '@/hooks/useCategories'
import { useAuth } from '@/contexts/AuthContext'
import { useCycle } from '@/contexts/cycleState'
import { ACCOUNT_TYPE_LABELS } from '@/types'
import { useOpenEntry } from '@/hooks/useOpenEntry'
import { formatCurrency, formatDate, getCurrentCycleMonthKey, getCustomMonthRange, getLocalDateString } from '@/lib/utils'
import { nextDayOfMonthDate, normalizeCreditCardBalanceForStorage } from '@/lib/creditCards'
import { formatLoanDue, getLoanAmountOwed } from '@/lib/loans'
import { constantPayment, debtFreeMonth, monthlyTotals, splitPurchases } from '@/lib/loanOverview'
import { getItemizationGap, labelPaymentSplits } from '@/lib/loanSummary'
import { afterScheduledLabel, scheduledByAccount } from '@/lib/scheduledBalances'
import { formatNet } from '@/lib/formatNet'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PageActions, PageNote, PageSwitch, PageTitle, PhoneActions } from '@/components/layout/PageActions'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { FormError } from '@/components/ui/form-error'
import { describeDataError, type FormErrorValue } from '@/lib/dataErrors'
import { resolveLoadState } from '@/lib/loadState'
import { registerEntityListener } from '@/lib/cacheEvents'
import { searchMatcher } from '@/lib/globalSearch'
import { useUndoDelete } from '@/hooks/useUndoDelete'
import { useCardPayment } from '@/hooks/useCardPayment'
import { TransactionForm, type TransactionFormValues } from '@/components/transactions/TransactionForm'
import { defaultCardPaymentDescription } from '@/lib/cardPayment'
import { TransactionEditHeader, TransactionEntryHeader } from '@/components/transactions/TransactionEntryHeader'
import { TransactionKindMenu } from '@/components/transactions/TransactionKindMenu'
import { entryDialogWidthClass, type TransactionKind } from '@/components/transactions/transactionKinds'
import { EntryTable, EntryTableSkeleton, EntryWindowFooter } from '@/components/transactions/EntryTable'
import { EntryToolbar, MonthMenu, SortItems, ViewMenu } from '@/components/transactions/EntryToolbar'
import { usePreferences } from '@/hooks/usePreferences'
import { useRenderWindow } from '@/hooks/useRenderWindow'
import { useLocalDate } from '@/hooks/useLocalDate'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { groupByDay, sortByDate, sumByCurrency, WINDOW_STEP, type TxSort } from '@/lib/transactionWindow'
import { formatDateRange } from '@/lib/entryDate'
import { buildRunningBalanceMap } from '@/lib/runningBalance'
import { buildTransactionsCsv, downloadCsv } from '@/lib/transactionCsv'
import { buildMonthNets, monthName } from '@/lib/monthJump'
import { cardAmountDue, loanProgress } from '@/lib/accountsOverview'
import { buildCategoryBreakdown } from '@/lib/categoryBreakdown'
import { AccountSummaryCard } from '@/components/accounts/AccountSummaryCard'
import { PastPayments, PayCardButton } from '@/components/accounts/CardPayments'
import { CycleCategories } from '@/components/accounts/CycleCategories'
import { LoanDueCard } from '@/components/accounts/LoanDueCard'
import { LoanSummaryBand } from '@/components/accounts/LoanSummaryBand'
import { LoanPurchaseTracker } from '@/components/accounts/LoanPurchaseTracker'
import { payNowDate, type LoanDeadline } from '@/lib/loanInstallments'
import { AccountForm, type AccountFormValues } from '@/components/accounts/AccountForm'
import type { CreditCardPayment, Transaction } from '@/types'
import type { AppLayoutContext } from '@/components/layout/AppLayout'

// Only loans draw it, so the chart library stays out of every other account's page.
const LoanPaymentsChart = lazy(() => import('@/components/accounts/LoanPaymentsChart'))

const SORTS: readonly TxSort[] = ['newest', 'oldest']

export default function AccountTransactionsPage() {
  const layout = useOutletContext<AppLayoutContext | null>()
  const { accountId } = useParams<{ accountId: string }>()
  const navigate = useNavigate()
  const { profile, user } = useAuth()
  const { accounts, error: accountsError, refetch: refetchAccounts, updateAccountWithAdjustment } = useAccounts()
  const { categories } = useCategories()
  const { transactions, loading, error: txError, errorDetail: txErrorDetail, refetch: refetchTransactions, createTransaction, updateTransaction, deleteTransaction } = useTransactions()

  const loadState = resolveLoadState({ loading, error: txError, hasData: transactions.length > 0 })
  const [filterType, setFilterType] = useState<string>('all')
  const [search, setSearch] = useState('')
  // Null is every month; kept with its account, so another account opens on its own latest month.
  const [chosenMonth, setChosenMonth] = useState<{ accountId?: string; month: string | null } | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  // Search handoff (LED-64): "See all" from the palette arrives as ?q=. Take it
  // while rendering, clear filters that would hide matches, then drop the param.
  const handoffQuery = searchParams.get('q')
  const [takenQuery, setTakenQuery] = useState<string | null>(null)
  if (handoffQuery !== takenQuery) {
    setTakenQuery(handoffQuery)
    if (handoffQuery !== null) {
      setSearch(handoffQuery)
      setFilterType('all')
      setChosenMonth({ accountId, month: null })
    }
  }
  useEffect(() => {
    if (handoffQuery === null) return
    setSearchParams((params) => {
      params.delete('q')
      return params
    }, { replace: true })
  }, [handoffQuery, setSearchParams])
  const [createOpen, setCreateOpen] = useState(false)
  /** Set by the Due card's payment button; cleared whenever the create dialog closes. */
  const [repaymentPrefill, setRepaymentPrefill] = useState<{ amount: number; date: string } | null>(null)
  const [transactionKind, setTransactionKind] = useState<TransactionKind>('expense')
  const [editAccountOpen, setEditAccountOpen] = useState(false)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const [formError, setFormError] = useState<FormErrorValue>(null)
  // The rows are kept with the card they were read for, so a card change never shows the last card's payments.
  const [paymentHistory, setPaymentHistory] = useState<{ accountId: string; rows: CreditCardPayment[] } | null>(null)
  const [paymentsError, setPaymentsError] = useState<string | null>(null)
  const [loanSection, setLoanSection] = useState<'overview' | 'activity'>('overview')
  const [phoneSection, setPhoneSection] = useState<'transactions' | 'categories' | 'payments'>('transactions')

  // Every card payment, from the header or the pane, saves the transfer, the payment record and the statement (LED-146).
  const { createWithStatement } = useCardPayment(createTransaction)
  // Undo restores a deleted card payment through the same path, so its payment record and statement come back too (LED-191).
  const { announceDeleted, announceDeleteFailed } = useUndoDelete(createWithStatement, refetchAccounts)

  const account = accounts.find((a) => a.id === accountId)
  const loanData = useLoanPurchases(account?.type === 'loan' ? accountId : undefined, account?.type === 'loan')
  const paymentSourceAccounts = useMemo(
    () => accounts.filter((a) => a.type !== 'credit_card' && a.type !== 'loan' && a.id !== accountId),
    [accounts, accountId]
  )

  const loanPaymentSource = useMemo(
    () => paymentSourceAccounts.find((source) => source.currency === account?.currency) ?? null,
    [account?.currency, paymentSourceAccounts]
  )

  const loanRepayment = loanProgress(loanData.purchases, loanData.allocations)
  const nextLoanDeadline = loanData.deadlines[0] ?? null
  const loanMonths = useMemo(() => monthlyTotals(loanData.deadlines), [loanData.deadlines])
  // The same amount every month is one sentence; months that differ are drawn (LED-358, LED-368).
  const loanMonthly = constantPayment(loanMonths)
  // Activity says which purchases each repayment paid (LED-361).
  const paymentSplits = useMemo(() => labelPaymentSplits(loanData.purchases, loanData.allocations), [loanData.purchases, loanData.allocations])
  // The purchases' own read: a failed one must not pass for "nothing repaid" (LED-356).
  const loanLoadState = resolveLoadState({ loading: loanData.loading, error: loanData.error, hasData: loanData.purchases.length > 0 })

  // Filter to only transactions involving this account (source or destination)
  const accountTransactions = useMemo(() => {
    return transactions.filter(
      (t) => t.account_id === accountId || t.to_account_id === accountId
    )
  }, [transactions, accountId])

  const { startDay, selectedMonth } = useCycle()
  const months = useMemo(
    () => buildMonthNets(accountTransactions, { startDay, currentKey: getCurrentCycleMonthKey(startDay), contextAccountId: accountId }),
    [accountTransactions, startDay, accountId]
  )
  // Opens on the newest month with entries; the menu holds the others and all of them together (LED-368).
  // A loan has about one payment a month, so it opens on all of them.
  const latestMonth = account?.type === 'loan' ? null : months.find((entry) => entry.count > 0)?.key ?? null
  const month = chosenMonth && chosenMonth.accountId === accountId ? chosenMonth.month : latestMonth
  const setMonth = (next: string | null) => setChosenMonth({ accountId, month: next })

  const monthTransactions = useMemo(() => {
    if (!month) return accountTransactions
    const range = getCustomMonthRange(month, startDay)
    return accountTransactions.filter((t) => t.date >= range.start && t.date <= range.end)
  }, [accountTransactions, month, startDay])

  const filtered = useMemo(() => {
    let result = monthTransactions
    if (filterType !== 'all') result = result.filter((t) => t.type === filterType)
    // Same rule as the search palette, so its "See all" count matches (LED-64).
    if (search) result = result.filter(searchMatcher(search))
    return result
  }, [monthTransactions, filterType, search])

  const clearAccountFilters = useCallback(() => {
    setFilterType('all')
    setSearch('')
  }, [])

  const { prefs, set: setPref } = usePreferences()
  const [sort, setSort] = useState<TxSort>('newest')
  const sorted = useMemo(() => sortByDate(filtered, sort), [filtered, sort])
  // Nets are relative to this account.
  const dayNets = useMemo(
    () => prefs.txView === 'grouped' ? new Map(groupByDay(filtered, accountId).map((day) => [day.date, day.net])) : undefined,
    [filtered, accountId, prefs.txView],
  )

  // Window the list (LED-60).
  const phone = useMediaQuery('(max-width: 767px)')
  // Export match (29a): exactly the rows the total counts, in the order on screen.
  const exportMatch = () =>
    downloadCsv(
      buildTransactionsCsv(sorted, buildRunningBalanceMap(accounts, transactions)),
      `ledger-${(account?.name ?? 'account').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`,
    )
  const { rendered, sentinelRef } = useRenderWindow(filtered.length, {
    step: phone ? WINDOW_STEP.mobile : WINDOW_STEP.desktop,
    resetKey: JSON.stringify([accountId, month, filterType, search, sort]),
  })

  const matchSum = useMemo(() => sumByCurrency(filtered, accountId), [filtered, accountId])
  const today = useLocalDate()
  const currency = account?.currency ?? profile?.default_currency ?? 'USD'
  // The stored balance already holds rows dated after today; say how much beside it (LED-251).
  const scheduledDelta = useMemo(
    () => (accountId ? scheduledByAccount(accounts, transactions, today).get(accountId) ?? 0 : 0),
    [accounts, transactions, today, accountId],
  )
  // "Where it went" (LED-98): this cycle's spending from this account, by category.
  const cycleRange = getCustomMonthRange(selectedMonth, startDay)
  const cycleNet = sumByCurrency(
    accountTransactions.filter((t) => t.date >= cycleRange.start && t.date <= cycleRange.end),
    accountId,
  )
  const categoryById = new Map(categories.map((category) => [category.id, category]))
  // Every row here belongs to this one account, so it is already in `currency`; no conversion needed.
  const { rows: cycleBreakdown } = buildCategoryBreakdown(
    accountTransactions.filter((t) => t.type === 'expense' && t.account_id === accountId && t.date >= cycleRange.start && t.date <= cycleRange.end),
    categoryById,
    currency,
  )

  const handleCreate = async (values: TransactionFormValues) => {
    const { error, errorDetail } = await createWithStatement(values as Parameters<typeof createTransaction>[0])
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    refetchAccounts()
    setCreateOpen(false)
    setRepaymentPrefill(null)
  }

  // Dated on the due date so the server splits it across purchases exactly as the schedule shows; a
  // deadline already past opens on today (payNowDate, LED-292), since the date decides the split.
  const handleRecordPayment = (deadline: LoanDeadline) => {
    setFormError(null)
    setTransactionKind('loan-repayment')
    setRepaymentPrefill({ amount: deadline.total, date: payNowDate(deadline.dueDate, new Date()) })
    setCreateOpen(true)
  }

  // The Due card's button opens the form prefilled for the next deadline (LED-146, LED-357).
  const openLoanPayment = () => {
    if (nextLoanDeadline) return handleRecordPayment(nextLoanDeadline)
    setFormError(null)
    setTransactionKind('loan-repayment')
    setCreateOpen(true)
  }

  const openCardPayment = () => {
    setFormError(null)
    setTransactionKind('card-payment')
    setCreateOpen(true)
  }

  const handleEdit = async (values: TransactionFormValues) => {
    if (!editingTx) return
    const { error, errorDetail } = await updateTransaction(editingTx.id, values as Parameters<typeof updateTransaction>[1])
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    refetchAccounts()
    // The database moved, added or removed the payment's history row and statement with the transfer
    // (LED-191, LED-230); updateTransaction re-reads the payment history (LED-306).
    setEditingTx(null)
  }

  // useCallback (LED-164): stable across a scroll/window-growth render so a
  // memoised TransactionRow's onDelete prop doesn't change identity every render.
  const handleDelete = useCallback(async function attempt(id: string) {
    const snapshot = transactions.find((t) => t.id === id)
    const { error } = await deleteTransaction(id)
    if (error) {
      announceDeleteFailed("Couldn't delete that transaction", () => void attempt(id))
      return
    }
    refetchAccounts()
    if (snapshot) announceDeleted([snapshot], `"${snapshot.description}" deleted`)
  }, [transactions, deleteTransaction, refetchAccounts, announceDeleteFailed, announceDeleted])

  const isCard = account?.type === 'credit_card'
  const fetchPaymentHistory = useCallback(async () => {
    if (!user || !accountId || !isCard) return
    const { data, error } = await supabase
      .from('credit_card_payments')
      .select('*')
      .eq('user_id', user.id)
      .eq('account_id', accountId)
      .order('payment_date', { ascending: false })
      .order('created_at', { ascending: false })

    if (error) {
      setPaymentsError(describeDataError(error, { action: 'load' })?.message ?? "Couldn't load payment history")
      return
    }
    setPaymentsError(null)
    setPaymentHistory({ accountId, rows: data ?? [] })
  }, [user, accountId, isCard])

  useEffect(() => {
    queueMicrotask(() => void fetchPaymentHistory())
  }, [fetchPaymentHistory])

  // A payment made from the global modal, or a card payment edited or deleted, signals here instead of
  // this page running a second listener of its own (LED-192, LED-306).
  useEffect(() => registerEntityListener('card-payments', () => void fetchPaymentHistory()), [fetchPaymentHistory])

  const historyLoaded = paymentHistory !== null && paymentHistory.accountId === accountId
  const historyRows = historyLoaded ? paymentHistory.rows : []
  const historyState = resolveLoadState({
    loading: !historyLoaded,
    error: paymentsError,
    hasData: historyRows.length > 0,
  })

  // Same path as editing the balance in the account form, so the change leaves an adjustment in history.
  const handleSetLoanAmount = async (owed: number) => {
    if (!account) return { error: 'Account not found' }
    const result = await updateAccountWithAdjustment(account.id, { balance: -owed }, account.balance)
    if (!result.error) refetchAccounts()
    return result
  }

  const handleAccountEdit = async (values: AccountFormValues) => {
    if (!account) return
    const { error, errorDetail } = await updateAccountWithAdjustment(account.id, normalizeCreditCardBalanceForStorage(values), account.balance)
    if (error) {
      setFormError({ message: error, detail: errorDetail ?? null })
      return
    }
    setFormError(null)
    setEditAccountOpen(false)
    refetchAccounts()
  }

  const openEntry = useOpenEntry({ onEdit: setEditingTx, onDelete: handleDelete })

  // A loan's line also carries its schedule, and its currency when that isn't the default (LED-356).
  const accountLine = account && [
    ACCOUNT_TYPE_LABELS[account.type],
    formatLoanDue(account),
    account.type !== 'loan' || account.currency !== (profile?.default_currency ?? 'USD') ? account.currency : null,
  ].filter(Boolean).join(', ')

  const isLoan = account?.type === 'loan'
  const showOverview = isLoan && loanSection === 'overview'
  const showList = isLoan ? loanSection === 'activity' : !phone || phoneSection === 'transactions'
  const canPayCard = paymentSourceAccounts.length > 0
  const due = isCard && account ? cardAmountDue(account) : 0
  const dueOn = isCard ? nextDayOfMonthDate(account?.due_day) : null
  const startEntry = (kind: TransactionKind) => {
    setFormError(null)
    setTransactionKind(kind)
    setCreateOpen(true)
  }
  const showLoanRepayment = Boolean(
    account && !isCard && accounts.some((candidate) => candidate.type === 'loan' && candidate.currency === account.currency)
  )
  const switcher = (label: string, value: string, onChange: (value: string) => void, options: [string, string][]) => (
    <Tabs value={value} onValueChange={onChange} className="max-md:w-full">
      <TabsList className="max-md:w-full" aria-label={label}>
        {options.map(([key, text]) => <TabsTrigger key={key} value={key}>{text}</TabsTrigger>)}
      </TabsList>
    </Tabs>
  )
  const count = `${filtered.length.toLocaleString()} ${filtered.length === 1 ? 'entry' : 'entries'}`

  return (
    <div className="page-shell space-y-4 py-4 md:space-y-5 md:pt-0 md:pb-8">
      <PageTitle><h1 className="truncate text-xl font-medium">{account?.name ?? 'Account'}</h1></PageTitle>
      {accountLine && <PageNote>{accountLine}</PageNote>}
      {isLoan && (
        <PageSwitch>
          {switcher('Loan sections', loanSection, (value) => setLoanSection(value as typeof loanSection), [['overview', 'Overview'], ['activity', 'Activity']])}
        </PageSwitch>
      )}
      {account && (
        <PageActions desktopOnly>
          <Button variant="outline" onClick={() => setEditAccountOpen(true)}><Pencil />Edit account</Button>
          {!isLoan && (
            <TransactionKindMenu
              onCaptureReceipt={layout ? () => layout.openReceiptCapture(account.is_active ? account.id : undefined) : undefined}
              showCardPayment={!isCard}
              showLoanRepayment={showLoanRepayment}
              onSelect={startEntry}
              trigger={<Button><Plus />Add transaction</Button>}
            />
          )}
        </PageActions>
      )}
      {account && (
        <PhoneActions>
          {showList && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="More list actions" />}>
                <Ellipsis />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <SortItems sort={sort} options={SORTS} onSort={(next) => setSort(next as TxSort)} />
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={prefs.txView === 'grouped'} onCheckedChange={(on) => setPref('txView', on ? 'grouped' : 'flat')} closeOnClick>Daily totals</DropdownMenuCheckboxItem>
                <DropdownMenuItem onClick={exportMatch} disabled={filtered.length === 0}><Download />Export</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="Edit account" onClick={() => setEditAccountOpen(true)}><Pencil /></Button>
        </PhoneActions>
      )}
          <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) setRepaymentPrefill(null) }}>
              <DialogContent className={`max-h-[calc(var(--vv-height,100dvh)-0.75rem)] ${entryDialogWidthClass(account?.type === 'loan' ? 'loan-repayment' : transactionKind)} grid-cols-[minmax(0,1fr)] overflow-y-auto p-3 sm:max-h-[90vh] sm:p-4`}>
              <TransactionEntryHeader
                kind={account?.type === 'loan' ? 'loan-repayment' : transactionKind}
                title={account?.type === 'loan' ? `Pay ${account.name}` : undefined}
                onChangeKind={setTransactionKind}
                showCardPayment={account?.type !== 'credit_card'}
                showLoanRepayment={showLoanRepayment}
              />
              <FormError error={formError} />
              <TransactionForm
                entryKind={account?.type === 'loan' ? 'loan-repayment' : transactionKind}
                onSubmit={handleCreate}
                onClose={() => { setCreateOpen(false); setRepaymentPrefill(null); setFormError(null) }}
                lockedAccountId={account?.type === 'loan' || transactionKind === 'card-payment' ? undefined : accountId}
                lockedCardAccountId={
                  account?.type === 'credit_card' && transactionKind === 'card-payment' ? account.id : undefined
                }
                lockedLoanAccountId={account?.type === 'loan' ? account.id : undefined}
                submitLabel={account?.type === 'loan' ? 'Record payment' : 'Save transaction'}
                defaultValues={account?.type === 'loan'
                  ? {
                      type: 'expense',
                      account_id: loanPaymentSource?.id ?? '',
                      to_account_id: account.id,
                      category_id: null,
                      currency: account.currency,
                      description: `Loan payment - ${account.name}`,
                      ...repaymentPrefill,
                    }
                  : account?.type === 'credit_card' && transactionKind === 'card-payment'
                    ? {
                        type: 'expense',
                        account_id: '',
                        to_account_id: account.id,
                        currency: account.currency,
                        description: defaultCardPaymentDescription(account.name),
                        ...(cardAmountDue(account) > 0 ? { amount: cardAmountDue(account) } : {}),
                      }
                    : transactionKind === 'card-payment'
                      ? { account_id: accountId, type: 'expense' }
                      : { account_id: accountId }}
              />
              {account?.type === 'loan' && !loanPaymentSource && (
                <p className="text-xs text-muted-foreground">Add a cash, wallet, checking, or savings account in {account.currency} to record this payment.</p>
              )}
            </DialogContent>
          </Dialog>

        {accountsError && !account && (
          <InlineLoadError message="Couldn't load this account's details." onRetry={() => void refetchAccounts()} />
        )}

        {account && showOverview && (
          <div className="grid items-start gap-4 md:gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,3.6fr)]">
            <LoanSummaryBand
              owed={getLoanAmountOwed(account)}
              currency={currency}
              state={loanLoadState}
              activeCount={splitPurchases(loanData.purchases).active.length}
              repayment={loanRepayment}
              debtFree={debtFreeMonth(loanData.deadlines)}
              unitemized={getItemizationGap(getLoanAmountOwed(account), loanData.purchases).gap > 0}
              scheduled={afterScheduledLabel(-scheduledDelta, currency, formatCurrency)}
              monthly={loanMonthly}
            >
              {loanMonthly === null && (
                <Suspense fallback={<Skeleton className="h-44 rounded-lg" />}>
                  <LoanPaymentsChart months={loanMonths} currency={currency} compact={phone} />
                </Suspense>
              )}
            </LoanSummaryBand>
            <LoanDueCard deadline={nextLoanDeadline} purchases={loanData.purchases} currency={currency} state={loanLoadState} onPay={openLoanPayment} compact={phone} />
          </div>
        )}
        {account && showOverview && (
          <LoanPurchaseTracker
            account={account}
            onAccountChanged={refetchAccounts}
            loanData={loanData}
            onSetLoanAmount={handleSetLoanAmount}
          />
        )}
        {account && !isLoan && (
          <AccountSummaryCard account={account} scheduled={scheduledDelta} cycleNet={cycleNet} cycleLabel={formatDateRange(cycleRange.start, cycleRange.end)}>
            {isCard && phone && (
              <div className="border-t border-border pt-4"><PayCardButton account={account} due={due} onPay={openCardPayment} canPay={canPayCard} /></div>
            )}
          </AccountSummaryCard>
        )}
        {account && !isLoan && phone && switcher('Account sections', phoneSection, (value) => setPhoneSection(value as typeof phoneSection), [
          ['transactions', 'Transactions'], ['categories', 'Categories'], ...(isCard ? [['payments', 'Payments'] as [string, string]] : []),
        ])}

        <div className={account && !isLoan ? 'grid items-start gap-4 md:gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : undefined}>
        {account && !isLoan && (!phone || phoneSection !== 'transactions') && (
          <aside className="grid gap-4 md:max-xl:grid-cols-2 md:gap-5 xl:col-start-2 xl:row-start-1" aria-label="Payments and spending">
            {isCard && (!phone || phoneSection === 'payments') && (
              <section className="rounded-xl border border-border bg-card p-4 md:p-6">
                {!phone && (
                  <>
                    <h2 className="text-title font-medium">Pay this card</h2>
                    <p className="money money-display mt-4 text-figure leading-9 font-medium">{formatCurrency(due, currency)}</p>
                    <p className="mt-1 mb-4 text-meta text-ink-2">
                      {account.statement_balance != null
                        ? `Statement ${formatCurrency(account.statement_balance, currency)}, paid ${formatCurrency(account.statement_paid_amount ?? 0, currency)}`
                        : 'Current balance'}
                      {dueOn && `, due ${formatDate(getLocalDateString(dueOn))}`}
                    </p>
                    <PayCardButton account={account} due={due} onPay={openCardPayment} canPay={canPayCard} />
                  </>
                )}
                <h3 className="mb-1 text-meta font-medium md:mt-5">Past payments</h3>
                <PastPayments rows={historyRows} state={historyState} error={paymentsError} currency={currency} />
              </section>
            )}
            {(!phone || phoneSection === 'categories') && (
              <section className="rounded-xl border border-border bg-card p-4 md:p-6">
                <h2 className="mb-4 text-title font-medium">This cycle by category</h2>
                <CycleCategories rows={cycleBreakdown} currency={currency} />
              </section>
            )}
          </aside>
        )}
        <div className="min-w-0 space-y-3 empty:hidden xl:col-start-1 xl:row-start-1">

        <Dialog open={editAccountOpen} onOpenChange={setEditAccountOpen}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Edit account</DialogTitle></DialogHeader>
            <FormError error={formError} />
            {account && (
              <AccountForm
                account={account}
                onSubmit={handleAccountEdit}
                onClose={() => { setEditAccountOpen(false); setFormError(null) }}
              />
            )}
          </DialogContent>
        </Dialog>

        {showList && !(loadState === 'empty' || (loadState === 'ready' && accountTransactions.length === 0)) && (
          <EntryToolbar
            search={search}
            onSearch={setSearch}
            type={filterType}
            onType={setFilterType}
            phone={phone}
            end={
              <>
                <ViewMenu
                  density={prefs.txDensity}
                  onDensity={(next) => setPref('txDensity', next)}
                  dayTotals={prefs.txView === 'grouped'}
                  onDayTotals={(on) => setPref('txView', on ? 'grouped' : 'flat')}
                >
                  <SortItems sort={sort} options={SORTS} onSort={(next) => setSort(next as TxSort)} />
                </ViewMenu>
                <Button variant="ghost" onClick={exportMatch} disabled={filtered.length === 0} aria-label={`Export ${count} as CSV`}><Download />Export</Button>
              </>
            }
          >
            <MonthMenu months={months} value={month} onPick={setMonth} phone={phone} />
          </EntryToolbar>
        )}

        {/* Transaction list */}
        {showList && loadState === 'stale-error' && (
          <InlineLoadError message="Couldn't refresh your transactions. Showing what was last loaded." onRetry={() => void refetchTransactions()} />
        )}
        {showList && (loadState === 'error' ? (
          <ErrorState title="Couldn't load your transactions" description={txError} detail={txErrorDetail} onRetry={() => void refetchTransactions()} />
        ) : loadState === 'loading' ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card"><EntryTableSkeleton /></div>
        ) : accountTransactions.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="Nothing recorded yet"
            action={
              <>
                <Button variant="outline" size="sm" onClick={() => navigate('/transactions?import=1')}><Upload />Import CSV</Button>
                <Button size="sm" onClick={() => startEntry('expense')}><Plus />Add transaction</Button>
              </>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={`Nothing matches${month ? ` in ${monthName(month)}` : ''}`}
            action={
              <>
                {month && <Button variant="outline" size="sm" onClick={() => setMonth(null)}>Look in all months</Button>}
                <Button variant="outline" size="sm" onClick={clearAccountFilters}>Clear filters</Button>
              </>
            }
          />
        ) : (
          <EntryTable
            label={`${account?.name ?? 'Account'} transactions`}
            className="overflow-hidden rounded-xl border border-border bg-card"
            entries={sorted.slice(0, rendered)}
            onOpen={openEntry}
            accountId={accountId}
            density={prefs.txDensity}
            days
            dayNets={dayNets}
            covers={paymentSplits}
            footer={{ label: month ? monthName(month).slice(0, 3) : 'Total', count, net: formatNet(matchSum) }}
            more={<EntryWindowFooter rendered={rendered} total={filtered.length} sentinelRef={sentinelRef} />}
          />
        ))}
        </div>
        </div>

        {/* Edit dialog */}
        <Dialog open={!!editingTx} onOpenChange={(open) => { if (!open) { setEditingTx(null); setFormError(null) } }}>
          <DialogContent className="max-h-[calc(var(--vv-height,100dvh)-0.75rem)] max-w-md grid-cols-[minmax(0,1fr)] overflow-y-auto p-3 sm:max-h-[90vh] sm:p-4">
            <TransactionEditHeader type={editingTx?.type ?? 'expense'} toAccountId={editingTx?.to_account_id ?? null} />
            <FormError error={formError} />
            {editingTx && (
              <TransactionForm
                isEditing
                defaultValues={{
                  type: editingTx.type,
                  account_id: editingTx.account_id,
                  to_account_id: editingTx.to_account_id,
                  category_id: editingTx.category_id,
                  amount: editingTx.amount,
                  currency: editingTx.currency,
                  exchange_rate: editingTx.exchange_rate ?? 1,
                  destination_amount: editingTx.destination_amount ?? null,
                  description: editingTx.description,
                  notes: editingTx.notes,
                  date: editingTx.date,
                  transfer_fee: editingTx.transfer_fee,
                  is_recurring: editingTx.is_recurring,
                  recurrence_interval: editingTx.recurrence_interval,
                  recurrence_end_date: editingTx.recurrence_end_date,
                  receipt_url: editingTx.receipt_url,
                }}
                onSubmit={handleEdit}
                onClose={() => { setEditingTx(null); setFormError(null) }}
              />
            )}
          </DialogContent>
        </Dialog>

    </div>
  )
}
