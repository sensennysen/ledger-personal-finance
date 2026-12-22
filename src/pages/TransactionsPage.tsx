import { CategoryLabel } from '@/components/ui/category-icon'
import { useState, useMemo, useRef, useCallback, useEffect, type ReactElement } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, Bookmark, CheckSquare, Download, Ellipsis, Plus, Tag, Trash2, Upload } from 'lucide-react'
import { useTransactions } from '@/hooks/useTransactions'
import { useCardPayment } from '@/hooks/useCardPayment'
import { useAuth } from '@/contexts/AuthContext'
import { useOpenEntry } from '@/hooks/useOpenEntry'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { useCycle } from '@/contexts/cycleState'
import { useNotify } from '@/contexts/notificationState'
import { useCategories } from '@/hooks/useCategories'
import { useAccounts } from '@/hooks/useAccounts'
import { useTransactionTemplates } from '@/hooks/useTransactionTemplates'
import { useSavedFilters } from '@/hooks/useSavedFilters'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'
import { useUndoDelete } from '@/hooks/useUndoDelete'
import { usePreferences } from '@/hooks/usePreferences'
import { useQuickLogDrafts } from '@/hooks/useQuickLogDrafts'
import { formatCurrency, getCustomMonthRange, getLocalDateString } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'
import { resolveLoadState } from '@/lib/loadState'
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PageActions, PhoneActions } from '@/components/layout/PageActions'
import { TransactionForm, type TransactionFormValues } from '@/components/transactions/TransactionForm'
import { TransactionEditHeader, TransactionEntryHeader } from '@/components/transactions/TransactionEntryHeader'
import { TransactionKindMenu } from '@/components/transactions/TransactionKindMenu'
import { entryDialogWidthClass, inferTransactionKind, type TransactionKind } from '@/components/transactions/transactionKinds'
import { EntryTable, EntryTableSkeleton, EntryWindowFooter } from '@/components/transactions/EntryTable'
import { EntryToolbar, SortItems, SortMenu, ViewMenu } from '@/components/transactions/EntryToolbar'
import { ActiveFilters, ActivityFilters, type ActivityList } from '@/components/transactions/ActivityFilters'
import { TemplatesDialog } from '@/components/transactions/TemplatesDialog'
import { QuickLogDraftList } from '@/components/transactions/QuickLogDraftList'
import { useRenderWindow } from '@/hooks/useRenderWindow'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { ACTIVITY_SORTS, groupByDay, isAmountSort, sortByAmount, sortByDate, sumByCurrency, WINDOW_STEP, type ActivitySort } from '@/lib/transactionWindow'
import { amountInCurrency } from '@/lib/exchangeRates'
import { buildRunningBalanceMap } from '@/lib/runningBalance'
import { buildTransactionsCsv, downloadCsv } from '@/lib/transactionCsv'
import { activeRecurringRows } from '@/lib/recurringTransactions'
import { formatDateRange } from '@/lib/entryDate'
import { formatNet } from '@/lib/formatNet'
import { searchMatcher } from '@/lib/globalSearch'
import { filterFromParams, isFilterActive, type ActivityFilter, type FilterType } from '@/lib/savedFilters'
import { filteredEmptyMessage } from '@/lib/filteredEmpty'
import { SavedFiltersDialog } from '@/components/transactions/SavedFiltersDialog'
import { SplitTransactionDialog, type SplitInput } from '@/components/transactions/SplitTransactionDialog'
import type { ImportCSVDialog as ImportCSVDialogComponent, ImportTx } from '@/components/transactions/ImportCSVDialog'
import { UNCATEGORIZED_VALUE } from '@/constants/accounts'
import type { Transaction } from '@/types'
import type { AppLayoutContext } from '@/components/layout/AppLayout'

export default function TransactionsPage() {
  const layout = useOutletContext<AppLayoutContext | null>()
  const { profile } = useAuth()
  const baseCurrency = profile?.default_currency ?? 'USD'
  const { table: rateTable } = useExchangeRates()
  const [filterType, setFilterType] = useState<string>('all')
  const [search, setSearch] = useState('')
  const { startDay, selectedMonth, setSelectedMonth } = useCycle()
  const [createOpen, setCreateOpen] = useState(false)
  const [transactionKind, setTransactionKind] = useState<TransactionKind>('expense')
  const [editingTx, setEditingTx] = useState<Transaction | null>(null)
  const [formError, setFormError] = useState<FormErrorValue>(null)
  const { prefs, set: setPref } = usePreferences()
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null)
  const [sort, setSort] = useState<ActivitySort>('newest')
  const [templatesOpen, setTemplatesOpen] = useState(false)

  // ── Bulk select ────────────────────────────────────────────
  const [selectMode, setSelectMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [recategorizeOpen, setRecategorizeOpen] = useState(false)
  const [recategorizeCategoryId, setRecategorizeCategoryId] = useState<string>(UNCATEGORIZED_VALUE)

  // ── Split ──────────────────────────────────────────────────
  const [splittingTx, setSplittingTx] = useState<Transaction | null>(null)

  // ── Import CSV ────────────────────────────────────────────
  const [searchParams, setSearchParams] = useSearchParams()
  const needsReview = searchParams.get('review') === 'needed'
  // Home's "All recurring" (LED-365): every entry that repeats, whatever its cycle.
  const repeating = !needsReview && searchParams.get('recurring') === '1'
  const list: ActivityList = needsReview ? 'review' : repeating ? 'recurring' : 'cycle'
  const draftQuery = useQuickLogDrafts(needsReview)
  const draftLoadState = resolveLoadState({
    loading: draftQuery.loading, error: draftQuery.error, hasData: draftQuery.drafts.length > 0,
  })
  const draftSearch = search.trim().toLowerCase()
  const reviewDrafts = draftQuery.drafts.filter((draft) => !activeTagFilter
    && (filterType === 'all' || draft.kind === filterType
      || (filterType === 'expense' && (draft.kind === 'card-payment' || draft.kind === 'loan-repayment')))
    && (!draftSearch || draft.phrase.toLowerCase().includes(draftSearch)
      || draft.description?.toLowerCase().includes(draftSearch)))
  const [previousList, setPreviousList] = useState(list)
  if (list !== previousList) {
    setPreviousList(list)
    if (list !== 'cycle') {
      setFilterType('all')
      setSearch('')
      setActiveTagFilter(null)
    }
  }
  const setList = (next: ActivityList) => setSearchParams((params) => {
    params.delete('review')
    params.delete('recurring')
    if (next === 'review') params.set('review', 'needed')
    if (next === 'recurring') params.set('recurring', '1')
    return params
  })
  const [importOpen, setImportOpen] = useState(() => searchParams.get('import') === '1')
  useEffect(() => {
    if (searchParams.has('import')) {
      setSearchParams((params) => {
        params.delete('import')
        return params
      }, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Search handoff (LED-64, LED-138): "See all" from the palette arrives as ?q=, and a saved
  // filter as ?q=&type=&tag=. Take it while rendering, replacing whatever filters were set so
  // none hides a match, then drop the params.
  const handoffFilter = filterFromParams(searchParams)
  const handoffKey = handoffFilter ? JSON.stringify(handoffFilter) : null
  const [takenKey, setTakenKey] = useState<string | null>(null)
  if (handoffKey !== takenKey) {
    setTakenKey(handoffKey)
    if (handoffFilter) {
      setSearch(handoffFilter.search)
      setFilterType(handoffFilter.type)
      setActiveTagFilter(handoffFilter.tag)
      setSort(handoffFilter.sort)
    }
  }
  useEffect(() => {
    if (handoffKey === null) return
    setSearchParams((params) => {
      params.delete('q')
      params.delete('type')
      params.delete('tag')
      params.delete('sort')
      return params
    }, { replace: true })
  }, [handoffKey, setSearchParams])

  // ── Templates ─────────────────────────────────────────────
  const { templates, loading: templatesLoading, error: templatesError, errorMessage: templatesErrorMessage, refetch: refetchTemplates, addTemplate, removeTemplate } = useTransactionTemplates()
  const templatesLoadState = resolveLoadState({ loading: templatesLoading, error: templatesError, hasData: templates.length > 0 })
  const { accounts } = useAccounts()

  // ── Saved filters (LED-138) ───────────────────────────────
  const savedFilters = useSavedFilters()
  const [savedFiltersOpen, setSavedFiltersOpen] = useState(false)
  const currentFilter = useMemo<ActivityFilter>(
    () => ({ type: filterType as FilterType, search, tag: activeTagFilter, sort }),
    [filterType, search, activeTagFilter, sort]
  )
  const applySavedFilter = (filter: ActivityFilter) => {
    setSearch(filter.search)
    setFilterType(filter.type)
    setActiveTagFilter(filter.tag)
    changeSort(filter.sort)
  }

  // tx pending "save as template" name input
  const [templateSourceTx, setTemplateSourceTx] = useState<Transaction | null>(null)
  const [templateName, setTemplateName] = useState('')
  // pre-filled values when opening "Add" dialog from a template
  const [templateDefaults, setTemplateDefaults] = useState<Partial<TransactionFormValues> | undefined>(undefined)

  const {
    transactions,
    loading,
    error,
    errorDetail,
    refetch,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    splitTransaction,
    bulkDeleteTransactions,
    bulkUpdateCategory,
    bulkCreateTransactions,
  } = useTransactions({ needsReview })
  const { createWithStatement } = useCardPayment(createTransaction)

  const notify = useNotify()
  const { categories } = useCategories()

  // The import editor downloads the first time it opens (LED-317), then stays mounted.
  const [ImportCSVDialog, setImportCSVDialog] = useState<typeof ImportCSVDialogComponent | null>(null)
  useEffect(() => {
    if (!importOpen || ImportCSVDialog) return
    let cancelled = false
    import('@/components/transactions/ImportCSVDialog').then(
      (module) => { if (!cancelled) setImportCSVDialog(() => module.ImportCSVDialog) },
      () => {
        if (cancelled) return
        setImportOpen(false)
        notify({
          severity: 'failure',
          title: "Couldn't open the import",
          // The browser keeps a failed import until the page reloads, so Retry reloads.
          body: navigator.onLine
            ? 'Reload the page and try again.'
            : "The CSV import downloads the first time it's used. Connect to the internet, then reload the page.",
          action: { label: 'Reload', run: () => window.location.reload() },
        })
      },
    )
    return () => { cancelled = true }
  }, [importOpen, ImportCSVDialog, notify])
  const loadState = resolveLoadState({ loading, error, hasData: transactions.length > 0 })

  // ── Helpers ────────────────────────────────────────────────

  // Through the card path, so undoing a deleted card payment restores its statement too (LED-191).
  const { announceDeleted, announceDeleteFailed } = useUndoDelete(createWithStatement)

  // ── Keyboard shortcuts ─────────────────────────────────────
  useKeyboardShortcut('n', useCallback(() => {
    setTemplateDefaults(undefined)
    setTransactionKind('expense')
    setCreateOpen(true)
  }, []))

  // ── Template handlers ──────────────────────────────────────

  const handleUseTemplate = (id: string) => {
    const t = templates.find((tmpl) => tmpl.id === id)
    if (!t) return
    setTemplateDefaults({
      ...t.values,
      date: getLocalDateString(),
    })
    const toAccountType = accounts.find((a) => a.id === t.values.to_account_id)?.type
    setTransactionKind(inferTransactionKind(t.values.type, t.values.to_account_id, toAccountType))
    setCreateOpen(true)
  }

  const saveTemplate = async (name: string, values: TransactionFormValues) => {
    const { error } = await addTemplate(name, values)
    if (!error) return
    notify({
      severity: 'failure',
      title: `Couldn't save the "${name}" template`,
      body: error,
      action: { label: 'Retry', run: () => void saveTemplate(name, values) },
    })
  }

  const deleteTemplate = async (id: string, name: string) => {
    const { error } = await removeTemplate(id)
    if (!error) return
    notify({
      severity: 'failure',
      title: `Couldn't remove the "${name}" template`,
      body: error,
      action: { label: 'Retry', run: () => void deleteTemplate(id, name) },
    })
  }

  const handleSaveTemplateConfirm = () => {
    if (!templateSourceTx || !templateName.trim()) return
    void saveTemplate(templateName.trim(), {
      type: templateSourceTx.type,
      account_id: templateSourceTx.account_id,
      to_account_id: templateSourceTx.to_account_id,
      category_id: templateSourceTx.category_id,
      subcategory_id: templateSourceTx.subcategory_id,
      amount: templateSourceTx.amount,
      currency: templateSourceTx.currency,
      exchange_rate: templateSourceTx.exchange_rate,
      destination_amount: templateSourceTx.destination_amount ?? null,
      description: templateSourceTx.description,
      notes: templateSourceTx.notes,
      date: templateSourceTx.date,
      transfer_fee: templateSourceTx.transfer_fee,
      is_recurring: templateSourceTx.is_recurring,
      recurrence_interval: templateSourceTx.recurrence_interval,
      recurrence_end_date: templateSourceTx.recurrence_end_date,
      receipt_url: null,
      tags: templateSourceTx.tags ?? [],
      goal_id: templateSourceTx.goal_id ?? null,
    })
    setTemplateSourceTx(null)
    setTemplateName('')
  }

  // ── Filtered / grouped ─────────────────────────────────────

  const cycleRange = useMemo(
    () => getCustomMonthRange(selectedMonth, startDay),
    [selectedMonth, startDay]
  )

  const cycleOnly = useMemo(
    () => needsReview ? transactions : repeating ? activeRecurringRows(transactions) : transactions.filter((t) => t.date >= cycleRange.start && t.date <= cycleRange.end),
    [transactions, cycleRange, needsReview, repeating]
  )

  const filtered = useMemo(() => {
    let result = cycleOnly
    if (filterType !== 'all') result = result.filter((t) => t.type === filterType)
    // Same rule as the search palette, so its "See all" count matches (LED-64).
    if (search) result = result.filter(searchMatcher(search))
    if (activeTagFilter) {
      result = result.filter((t) => t.tags?.includes(activeTagFilter))
    }
    return result
  }, [cycleOnly, filterType, search, activeTagFilter])

  const period = needsReview ? 'the entries to review' : repeating ? 'the entries that repeat' : formatDateRange(cycleRange.start, cycleRange.end)

  const goToAdjacentCycle = useCallback(
    (delta: number) => {
      const [year, month] = selectedMonth.split('-').map(Number)
      const date = new Date(year, month - 1 + delta, 1)
      setSelectedMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)
    },
    [selectedMonth, setSelectedMonth]
  )

  const pageTopRef = useRef<HTMLDivElement>(null)

  // Switching between date and amount changes the list's shape, so start it from the top.
  const changeSort = (next: ActivitySort) => {
    if (isAmountSort(next) !== isAmountSort(sort)) pageTopRef.current?.scrollIntoView({ block: 'start' })
    setSort(next)
  }

  const clearActivityFilters = useCallback(() => {
    setFilterType('all')
    setSearch('')
    setActiveTagFilter(null)
  }, [])

  const allTags = useMemo(
    () => [...new Set(transactions.flatMap((t) => t.tags ?? []))],
    [transactions]
  )

  // Amount sorts (LED-241) rank the whole filtered set, in the default currency; a row with no rate
  // is not compared one to one and sorts last.
  const amountSorted = isAmountSort(sort)
  const flatSorted = useMemo(
    () =>
      isAmountSort(sort)
        ? sortByAmount(filtered, sort, (tx) => amountInCurrency(tx, baseCurrency, rateTable))
        : sortByDate(filtered, sort),
    [filtered, sort, baseCurrency, rateTable]
  )
  const matchSum = useMemo(() => sumByCurrency(filtered), [filtered])

  // Window the list (LED-60). The cycle is left out of the reset key so
  // stepping it keeps the window and the scroll position.
  const phone = useMediaQuery('(max-width: 767px)')
  const { rendered, sentinelRef } = useRenderWindow(filtered.length, {
    step: phone ? WINDOW_STEP.mobile : WINDOW_STEP.desktop,
    resetKey: JSON.stringify([filterType, search, activeTagFilter, sort, list]),
  })
  // Whole days, even when the window cuts the last one short.
  const showDayNets = prefs.txView === 'grouped' && !amountSorted
  const dayNets = useMemo(
    () => showDayNets ? new Map(groupByDay(filtered).map((day) => [day.date, day.net])) : undefined,
    [filtered, showDayNets],
  )

  // ── Handlers ───────────────────────────────────────────────

  const handleCreate = async (values: TransactionFormValues) => {
    const { error, errorDetail } = await createWithStatement(values as Parameters<typeof createTransaction>[0])
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    setCreateOpen(false)
  }

  const handleEdit = async (values: TransactionFormValues) => {
    if (!editingTx) return
    const { error, errorDetail } = await updateTransaction(editingTx.id, values as Parameters<typeof updateTransaction>[1])
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    // The database moved, added or removed the card's payment row and statement with the edit
    // (LED-191, LED-230); updateTransaction re-reads balances and the card views (LED-306).
    setEditingTx(null)
  }

  // useCallback (LED-164): stable across a scroll/window-growth render so a
  // memoised row's onDelete prop doesn't change identity every render.
  const handleDelete = useCallback(async function attempt(id: string) {
    const snapshot = transactions.find((t) => t.id === id)
    const { error } = await deleteTransaction(id)
    if (error) {
      announceDeleteFailed("Couldn't delete that transaction", () => void attempt(id))
      return
    }
    if (snapshot) announceDeleted([snapshot], `"${snapshot.description}" deleted`)
  }, [transactions, deleteTransaction, announceDeleteFailed, announceDeleted])

  const deleteMany = async (ids: string[], snapshots: Transaction[]) => {
    const label = `${ids.length} transaction${ids.length !== 1 ? 's' : ''}`
    const { error } = await bulkDeleteTransactions(ids)
    if (error) {
      announceDeleteFailed(`Couldn't delete ${label}`, () => void deleteMany(ids, snapshots))
      return
    }
    announceDeleted(snapshots, `${label} deleted`)
  }

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds)
    const snapshots = transactions.filter((t) => ids.includes(t.id))
    setSelectedIds(new Set())
    setSelectMode(false)
    await deleteMany(ids, snapshots)
  }

  const handleBulkRecategorize = async () => {
    const ids = Array.from(selectedIds)
    const catId = recategorizeCategoryId === UNCATEGORIZED_VALUE ? null : recategorizeCategoryId
    await bulkUpdateCategory(ids, catId)
    setSelectedIds(new Set())
    setSelectMode(false)
    setRecategorizeOpen(false)
    setRecategorizeCategoryId(UNCATEGORIZED_VALUE)
  }

  // useCallback (LED-164): stable across a scroll/window-growth render so a
  // memoised row's onToggle prop doesn't change identity every render.
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const selectAll = () => setSelectedIds(new Set(filtered.map((t) => t.id)))
  const deselectAll = () => setSelectedIds(new Set())

  const toggleSelectMode = () => {
    setSelectMode((prev) => !prev)
    setSelectedIds(new Set())
  }

  // ── Split handler ──────────────────────────────────────────

  // The split is one database call. On failure the dialog closes and the notification's Retry
  // repeats the same call with the same lines, so nothing typed is lost.
  const runSplit = async (tx: Transaction, splits: SplitInput[]) => {
    const { error } = await splitTransaction(tx.id, splits)
    if (!error) return
    notify({
      severity: 'failure',
      title: "Couldn't split that transaction",
      body: error,
      action: navigator.onLine ? { label: 'Retry', run: () => void runSplit(tx, splits) } : undefined,
    })
  }

  const handleSplitConfirm = async (splits: SplitInput[]) => {
    if (!splittingTx) return
    await runSplit(splittingTx, splits)
    setSplittingTx(null)
  }

  // ── Import handler ─────────────────────────────────────────

  const handleImport = async (txs: ImportTx[]): Promise<{ imported: number; error: string | null }> => {
    const rows = txs.map((t) => ({
      type: t.type,
      account_id: t.account_id,
      to_account_id: t.to_account_id,
      category_id: t.category_id as string | null,
      subcategory_id: null as string | null,
      amount: t.amount,
      currency: t.currency,
      exchange_rate: 1,
      destination_amount: t.destination_amount ?? null,
      description: t.description,
      notes: null as string | null,
      date: t.date,
      transfer_fee: null as number | null,
      is_recurring: false,
      recurrence_interval: null as null,
      recurrence_end_date: null as string | null,
      receipt_url: null as string | null,
      // A converted row keeps the statement's own amount and currency, so a re-import at another rate is still caught.
      ...(t.original ? { original_amount: t.original.amount, original_currency: t.original.currency } : {}),
    }))
    const result = await bulkCreateTransactions(rows)
    return { imported: result.imported ?? 0, error: result.error ?? null }
  }

  // ── Render ─────────────────────────────────────────────────

  const handleSaveTemplate = (t: Transaction) => {
    setTemplateSourceTx(t)
    setTemplateName(t.description)
  }
  const markReviewed = (tx: Transaction) => {
    void updateTransaction(tx.id, { reviewed_at: new Date().toISOString() }).then((result) => {
      notify(result.error
        ? { severity: 'failure', title: "Couldn't mark the entry reviewed", body: result.error }
        : { severity: 'success', title: result.queued ? 'Review queued' : 'Entry marked reviewed' })
    })
  }

  const openEntry = useOpenEntry({
    onEdit: setEditingTx,
    onDelete: handleDelete,
    onSplit: setSplittingTx,
    onSaveTemplate: handleSaveTemplate,
    onMarkReviewed: markReviewed,
  })

  // Export match (29a): exactly the rows the total counts, in the order on screen, not just the rendered window.
  const exportMatch = () =>
    downloadCsv(
      buildTransactionsCsv(flatSorted, buildRunningBalanceMap(accounts, transactions)),
      `ledger-activity_${list === 'cycle' ? selectedMonth : list}.csv`,
    )

  const plainNet = (type: 'income' | 'expense') =>
    Object.entries(sumByCurrency(filtered.filter((tx) => tx.type === type)))
      .map(([currency, amount]) => formatCurrency(Math.abs(amount), currency)).join(' · ')
  const moneyIn = plainNet('income')
  const moneyOut = plainNet('expense')
  const count = `${filtered.length.toLocaleString()} ${filtered.length === 1 ? 'entry' : 'entries'}`
  const openCreate = (kind: TransactionKind) => {
    setTemplateDefaults(undefined)
    setFormError(null)
    setTransactionKind(kind)
    setCreateOpen(true)
  }
  const addMenu = (trigger: ReactElement) => (
    <TransactionKindMenu
      onQuickLog={layout?.openQuickLog}
      onCaptureReceipt={layout?.openReceiptCapture}
      onTemplates={() => setTemplatesOpen(true)}
      onSelect={openCreate}
      trigger={trigger}
    />
  )
  const canSaveFilter = isFilterActive(currentFilter)

  return (
    <div className="page-shell py-4 md:pt-0 md:pb-8">
      <PageActions desktopOnly>
        <Button variant="outline" onClick={() => setImportOpen(true)}><Upload />Import</Button>
        {addMenu(<Button><Plus />Add transaction</Button>)}
      </PageActions>
      <PhoneActions>
        <Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="Import CSV" onClick={() => setImportOpen(true)}><Upload /></Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="More list actions" />}>
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <SortItems sort={sort} options={ACTIVITY_SORTS} onSort={changeSort} />
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={prefs.txView === 'grouped'} onCheckedChange={(on) => setPref('txView', on ? 'grouped' : 'flat')} closeOnClick>Daily totals</DropdownMenuCheckboxItem>
            <DropdownMenuCheckboxItem checked={selectMode} onCheckedChange={toggleSelectMode} closeOnClick>Select entries</DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setTemplatesOpen(true)}><Bookmark />Templates</DropdownMenuItem>
            <DropdownMenuItem onClick={exportMatch} disabled={filtered.length === 0}><Download />Export</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </PhoneActions>
      <div ref={pageTopRef} className="min-w-0 space-y-4 md:space-y-5">
        <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) { setTemplateDefaults(undefined); setFormError(null) } }}>
          <DialogContent className={`max-h-[calc(var(--vv-height,100dvh)-0.75rem)] ${entryDialogWidthClass(transactionKind)} grid-cols-[minmax(0,1fr)] overflow-y-auto p-3 sm:max-h-[90vh] sm:p-4`}>
            <TransactionEntryHeader kind={transactionKind} onChangeKind={setTransactionKind} />
            <FormError error={formError} />
            <TransactionForm
              entryKind={transactionKind}
              defaultValues={templateDefaults}
              onSubmit={handleCreate}
              onClose={() => { setCreateOpen(false); setTemplateDefaults(undefined); setFormError(null) }}
            />
          </DialogContent>
        </Dialog>

        {selectMode ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Selected entries">
            <p className="mr-2 text-sm font-medium" aria-live="polite">{selectedIds.size} selected</p>
            <Button variant="ghost" className="max-md:h-11" onClick={selectedIds.size === filtered.length ? deselectAll : selectAll}>
              {selectedIds.size === filtered.length && filtered.length > 0 ? 'Clear' : `Select all ${filtered.length}`}
            </Button>
            <Button variant="outline" className="max-md:h-11" disabled={selectedIds.size === 0} onClick={() => setRecategorizeOpen(true)}><Tag />Change category</Button>
            <Button variant="destructive" className="max-md:h-11" disabled={selectedIds.size === 0} onClick={handleBulkDelete}><Trash2 />Delete</Button>
            <Button variant="outline" className="ml-auto max-md:h-11" onClick={toggleSelectMode}>Done</Button>
          </div>
        ) : loadState !== 'empty' && (
          <EntryToolbar
            search={search}
            onSearch={setSearch}
            searchLabel={needsReview ? 'Search entries to review' : 'Search transactions'}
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
                  selecting={selectMode}
                  onSelecting={toggleSelectMode}
                />
                <Button variant="ghost" onClick={exportMatch} disabled={filtered.length === 0} aria-label={`Export ${count} as CSV`}><Download />Export</Button>
              </>
            }
          >
            <ActivityFilters
              phone={phone}
              matchCount={filtered.length}
              list={list}
              onList={setList}
              tags={allTags}
              tag={activeTagFilter}
              onTag={setActiveTagFilter}
              savedCount={savedFilters.filters.length}
              canSave={canSaveFilter}
              onSaved={() => setSavedFiltersOpen(true)}
            />
            {!phone && <SortMenu sort={sort} options={ACTIVITY_SORTS} onSort={changeSort} />}
          </EntryToolbar>
        )}
        <ActiveFilters list={list} onList={setList} tag={activeTagFilter} onTag={setActiveTagFilter} />

        {/* Transaction list */}
        {needsReview && (
          <>
            {draftLoadState === 'loading' && <Skeleton aria-label="Loading Quick Log drafts" className="h-20 bg-skeleton-page" />}
            {draftQuery.error && <InlineLoadError message={draftQuery.error} onRetry={() => void draftQuery.refetch()} />}
            {reviewDrafts.length > 0 && layout && (
              <QuickLogDraftList drafts={reviewDrafts} canDiscard={draftQuery.isOnline} onEdit={layout.openQuickLogDraft} />
            )}
          </>
        )}
        {loadState === 'stale-error' && (
          <InlineLoadError message="Couldn't refresh your transactions. Showing what was last loaded." onRetry={() => void refetch()} />
        )}
        {loadState === 'error' ? (
          <ErrorState title="Couldn't load your transactions" description={error} detail={errorDetail} onRetry={() => void refetch()} />
        ) : loadState === 'loading' ? (
          <div className="overflow-hidden rounded-xl border border-border bg-card"><EntryTableSkeleton rows={10} /></div>
        ) : transactions.length === 0 && needsReview ? (
          draftLoadState === 'empty' ? (
            <EmptyState icon={CheckSquare} title="No transactions need review"
              action={<Button variant="outline" size="sm" onClick={() => setList('cycle')}>Show all activity</Button>} />
          ) : draftLoadState === 'ready' && reviewDrafts.length === 0 ? (
            <EmptyState icon={CheckSquare} title="No drafts match your filters"
              action={<Button variant="outline" size="sm" onClick={clearActivityFilters}>Clear filters</Button>} />
          ) : null
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title="Nothing recorded yet"
            action={
              <>
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}><Upload />Import CSV</Button>
                {addMenu(<Button size="sm"><Plus />Add transaction</Button>)}
              </>
            }
          />
        ) : cycleOnly.length === 0 && repeating ? (
          <EmptyState icon={ArrowLeftRight} title="Nothing repeats yet"
            action={<Button variant="outline" size="sm" onClick={() => setList('cycle')}>Show all activity</Button>} />
        ) : cycleOnly.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={`No transactions in ${period}`}
            action={
              <Button variant="outline" size="sm" onClick={() => goToAdjacentCycle(-1)}>
                Try previous cycle
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            {...filteredEmptyMessage(
              { type: filterType, search, tag: activeTagFilter },
              period,
            )}
            action={
              <Button variant="outline" size="sm" onClick={clearActivityFilters}>
                Show all {cycleOnly.length}
              </Button>
            }
          />
        ) : (
          <>
            {phone && (
              <p className="flex justify-between gap-3 text-meta text-muted-foreground">
                <span>{count}</span>
                <span className="truncate">
                  {moneyIn && <>In <span className="money">{moneyIn}</span></>}
                  {moneyIn && moneyOut && ', out '}
                  {!moneyIn && moneyOut && 'Out '}
                  {moneyOut && <span className="money">{moneyOut}</span>}
                </span>
              </p>
            )}
            <EntryTable
              label="Transactions"
              className="overflow-hidden rounded-xl border border-border bg-card"
              entries={flatSorted.slice(0, rendered)}
              onOpen={openEntry}
              showAccount
              density={prefs.txDensity}
              days
              dayNets={dayNets}
              dateEveryRow={amountSorted}
              selection={selectMode ? { ids: selectedIds, onToggle: toggleSelect } : undefined}
              footer={{
                label: 'Total',
                count,
                detail: moneyIn && moneyOut ? `Income ${moneyIn}, expenses ${moneyOut}` : undefined,
                net: formatNet(matchSum),
                final: true,
              }}
              more={<EntryWindowFooter rendered={rendered} total={filtered.length} sentinelRef={sentinelRef} />}
            />
          </>
        )}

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

        {/* Bulk re-categorize dialog */}
        <Dialog open={recategorizeOpen} onOpenChange={setRecategorizeOpen}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Change category of {selectedIds.size} {selectedIds.size === 1 ? 'entry' : 'entries'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <Label>New category</Label>
                <Select value={recategorizeCategoryId} onValueChange={(v) => setRecategorizeCategoryId(v ?? '')}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category">
                      {recategorizeCategoryId === UNCATEGORIZED_VALUE
                        ? 'Uncategorized'
                        : (() => {
                            const cat = categories.find((c) => c.id === recategorizeCategoryId)
                            return cat ? <CategoryLabel icon={cat.icon} name={cat.name} /> : 'Select category'
                          })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={UNCATEGORIZED_VALUE}>Uncategorized</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <CategoryLabel icon={c.icon} name={c.name} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setRecategorizeOpen(false)}>Cancel</Button>
                <Button onClick={handleBulkRecategorize}>Apply</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Save as template dialog */}
        <Dialog open={!!templateSourceTx} onOpenChange={(open) => { if (!open) { setTemplateSourceTx(null); setTemplateName('') } }}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>Save as template</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <Label htmlFor="template-name">Template name</Label>
                <Input
                  id="template-name"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="e.g. Daily commute"
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSaveTemplateConfirm() }}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => { setTemplateSourceTx(null); setTemplateName('') }}>Cancel</Button>
                <Button onClick={handleSaveTemplateConfirm} disabled={!templateName.trim()}>Save</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <TemplatesDialog
          open={templatesOpen}
          onOpenChange={setTemplatesOpen}
          templates={templates}
          error={templatesLoadState === 'error' || templatesLoadState === 'stale-error' ? templatesErrorMessage(templatesLoadState === 'stale-error') : null}
          onRetry={() => void refetchTemplates()}
          onUse={(id) => { setTemplatesOpen(false); handleUseTemplate(id) }}
          onRemove={(id, name) => void deleteTemplate(id, name)}
        />

        <SavedFiltersDialog
          open={savedFiltersOpen}
          onOpenChange={setSavedFiltersOpen}
          current={currentFilter}
          filters={savedFilters.filters}
          loading={savedFilters.loading}
          error={savedFilters.error}
          errorDetail={savedFilters.errorDetail}
          skipped={savedFilters.skipped}
          onRetry={() => void savedFilters.refetch()}
          onSave={(name) => savedFilters.save(name, currentFilter)}
          onRename={savedFilters.rename}
          onDelete={savedFilters.remove}
          onApply={applySavedFilter}
        />

        {/* Split transaction dialog */}
        {splittingTx && (
          <SplitTransactionDialog
            tx={splittingTx}
            open={!!splittingTx}
            onOpenChange={(open) => { if (!open) setSplittingTx(null) }}
            onConfirm={handleSplitConfirm}
          />
        )}

        {/* Import CSV dialog */}
        {ImportCSVDialog && (
          <ImportCSVDialog
            open={importOpen}
            onOpenChange={setImportOpen}
            onImport={handleImport}
          />
        )}

      </div>
    </div>
  )
}
