import { CategoryLabel } from '@/components/ui/category-icon'
import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { Plus, Search, ArrowLeftRight, ChevronDown, ChevronRight, Check, ListChecks, Upload, CheckSquare, Square, Tag, Trash2, Bookmark, X, Keyboard, LayoutList, AlignJustify, SlidersHorizontal } from 'lucide-react'
import { useTransactions } from '@/hooks/useTransactions'
import { useCardPayment } from '@/hooks/useCardPayment'
import { useAuth } from '@/contexts/AuthContext'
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
import { formatCurrency, getCustomMonthRange, getCurrentCycleMonthKey, getLocalDateString } from '@/lib/utils'
import { MINUS } from '@/lib/netSign'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'
import { InteractiveRow } from '@/components/ui/interactive-row'
import { resolveLoadState } from '@/lib/loadState'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { TransactionForm, type TransactionFormValues } from '@/components/transactions/TransactionForm'
import { TransactionEditHeader, TransactionEntryHeader } from '@/components/transactions/TransactionEntryHeader'
import { TransactionKindMenu } from '@/components/transactions/TransactionKindMenu'
import { entryDialogWidthClass, inferTransactionKind, type TransactionKind } from '@/components/transactions/transactionKinds'
import { TransactionRow } from '@/components/transactions/TransactionRow'
import { QuickLogDraftList } from '@/components/transactions/QuickLogDraftList'
import { DayCard, TableSurface, TransactionDayList, WindowFooter } from '@/components/transactions/TransactionDayList'
import { ResultBar, ResultBarLayout } from '@/components/transactions/ResultBar'
import { MonthRail } from '@/components/transactions/MonthJump'
import { useRenderWindow } from '@/hooks/useRenderWindow'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { ACTIVITY_SORTS, effectiveDensity, groupByDay, isAmountSort, sliceGroups, sortByAmount, sortByDate, sumByCurrency, WINDOW_STEP, type ActivitySort } from '@/lib/transactionWindow'
import { amountInCurrency } from '@/lib/exchangeRates'
import { buildRunningBalanceMap } from '@/lib/runningBalance'
import { buildTransactionsCsv, downloadCsv } from '@/lib/transactionCsv'
import { FilterTopCategories } from '@/components/transactions/FilterTopCategories'
import { buildMonthNets } from '@/lib/monthJump'
import { searchMatcher } from '@/lib/globalSearch'
import { filterFromParams, isFilterActive, type ActivityFilter, type FilterType } from '@/lib/savedFilters'
import { filteredEmptyMessage } from '@/lib/filteredEmpty'
import { SavedFiltersDialog } from '@/components/transactions/SavedFiltersDialog'
import { SplitTransactionDialog, type SplitInput } from '@/components/transactions/SplitTransactionDialog'
import type { ImportCSVDialog as ImportCSVDialogComponent, ImportTx } from '@/components/transactions/ImportCSVDialog'
import { UNCATEGORIZED_VALUE } from '@/constants/accounts'
import { TRANSACTION_TYPE_COLOR } from '@/constants/accounts'
import type { Transaction } from '@/types'
import type { AppLayoutContext } from '@/components/layout/AppLayout'
import { transactionNeedsReview } from '@/hooks/useTransactions.helpers'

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
  const [filtersOpen, setFiltersOpen] = useState(false)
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
  const [previousReviewMode, setPreviousReviewMode] = useState(needsReview)
  if (needsReview !== previousReviewMode) {
    setPreviousReviewMode(needsReview)
    if (needsReview) {
      setFilterType('all')
      setSearch('')
      setActiveTagFilter(null)
    }
  }
  const setReviewMode = (enabled: boolean) => setSearchParams((params) => {
    if (enabled) params.set('review', 'needed')
    else params.delete('review')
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
    () => needsReview ? transactions : transactions.filter((t) => t.date >= cycleRange.start && t.date <= cycleRange.end),
    [transactions, cycleRange, needsReview]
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

  const cycleDateLabel = useCallback(
    (value: string) =>
      new Date(value + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    []
  )

  const goToAdjacentCycle = useCallback(
    (delta: number) => {
      const [year, month] = selectedMonth.split('-').map(Number)
      const date = new Date(year, month - 1 + delta, 1)
      setSelectedMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)
    },
    [selectedMonth, setSelectedMonth]
  )

  // Month jump (LED-62): every cycle with its net, unfiltered; picking one moves
  // the shared cycle, as the stepper does, and returns to the top of the list.
  const pageTopRef = useRef<HTMLDivElement>(null)
  const months = useMemo(
    () => buildMonthNets(transactions, { startDay, currentKey: getCurrentCycleMonthKey(startDay) }),
    [transactions, startDay]
  )
  const showMonthJump = (loadState === 'ready' || loadState === 'stale-error') && months.length > 0
  const jumpToMonth = useCallback(
    (key: string) => {
      setSelectedMonth(key)
      pageTopRef.current?.scrollIntoView({ block: 'start' })
    },
    [setSelectedMonth]
  )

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
  const grouped = useMemo(() => (isAmountSort(sort) ? [] : groupByDay(filtered, undefined, sort)), [filtered, sort])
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
  const compactList = useMediaQuery('(max-width: 767px)')
  const density = effectiveDensity(prefs.txDensity, compactList)
  const tableList = !compactList && density === 'compact'
  const { rendered, sentinelRef } = useRenderWindow(filtered.length, {
    step: compactList ? WINDOW_STEP.mobile : WINDOW_STEP.desktop,
    resetKey: JSON.stringify([filterType, search, activeTagFilter, prefs.txView, sort, needsReview]),
  })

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
  // memoised TransactionRow's onDelete prop doesn't change identity every render.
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
  // memoised TransactionRow's onSelect prop doesn't change identity every render.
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

  const activeFilterCount =
    (filterType !== 'all' ? 1 : 0) +
    (activeTagFilter ? 1 : 0) +
    (selectedMonth !== getCurrentCycleMonthKey(startDay) ? 1 : 0)

  // ── Render ─────────────────────────────────────────────────

  // useCallback (LED-164): stable across a scroll/window-growth render so a
  // memoised TransactionRow's onSaveTemplate prop doesn't change identity every render.
  const handleSaveTemplate = useCallback((t: Transaction) => {
    setTemplateSourceTx(t)
    setTemplateName(t.description)
  }, [])
  const markReviewed = (tx: Transaction) => {
    void updateTransaction(tx.id, { reviewed_at: new Date().toISOString() }).then((result) => {
      notify(result.error
        ? { severity: 'failure', title: "Couldn't mark the entry reviewed", body: result.error }
        : { severity: 'success', title: result.queued ? 'Review queued' : 'Entry marked reviewed' })
    })
  }

  const renderRow = (tx: Transaction) => (
    <TransactionRow
      key={tx.id}
      tx={tx}
      onEdit={setEditingTx}
      onDelete={handleDelete}
      onSplit={setSplittingTx}
      onSaveTemplate={handleSaveTemplate}
      onMarkReviewed={transactionNeedsReview(tx) ? markReviewed : undefined}
      selectable={selectMode}
      selected={selectedIds.has(tx.id)}
      onSelect={toggleSelect}
      dense={density === 'compact'}
      showDate={amountSorted}
      variant={compactList ? 'list' : tableList ? 'table' : 'card'}
      baseCurrency={baseCurrency}
    />
  )

  // Export match (29a): exactly the rows the bar counts, in the order on screen, not just the rendered window.
  const exportMatch = () =>
    downloadCsv(
      buildTransactionsCsv(flatSorted, buildRunningBalanceMap(accounts, transactions)),
      `ledger-activity_${selectedMonth}.csv`,
    )

  const resultBar = (
    <ResultBar
      matchCount={filtered.length}
      total={cycleOnly.length}
      totalLabel={needsReview ? 'pending review' : 'this cycle'}
      sum={matchSum}
      sort={sort}
      onSortChange={changeSort}
      sortOptions={ACTIVITY_SORTS}
      density={density}
      onDensityChange={(next) => setPref('txDensity', next)}
      onExport={exportMatch}
      savedFilters={{
        count: savedFilters.filters.length,
        canSave: isFilterActive(currentFilter),
        onOpen: () => setSavedFiltersOpen(true),
      }}
      onSelect={toggleSelectMode}
      selecting={selectMode}
      onImport={() => setImportOpen(true)}
      compact={compactList}
    />
  )

  return (
    <div className="mx-auto flex w-full max-w-6xl gap-6 p-4 md:p-6">
      <div ref={pageTopRef} className="min-w-0 flex-1 space-y-4">
        <Button
          type="button"
          variant={needsReview ? 'default' : 'outline'}
          className={`h-12 w-full justify-start gap-3 rounded-xl px-4 text-sm font-medium md:hidden ${
            needsReview ? '' : 'border-primary/35 bg-primary/10 text-foreground hover:bg-primary/15 dark:border-primary/35 dark:bg-primary/10 dark:hover:bg-primary/15'
          }`}
          aria-pressed={needsReview}
          onClick={() => setReviewMode(!needsReview)}
        >
          <ListChecks className={needsReview ? 'size-5' : 'size-5 text-primary'} aria-hidden />
          Needs review
          {needsReview ? <Check className="ml-auto size-4" aria-hidden /> : <ChevronRight className="ml-auto size-4 text-primary" aria-hidden />}
        </Button>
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

        {/* Bulk action bar / Filter row */}
        {selectMode && selectedIds.size > 0 ? (
          <div className="flex flex-wrap items-center gap-2 p-3 bg-primary/5 border border-primary/20 rounded-xl">
            <span className="text-sm font-medium flex-1 min-w-0">
              {selectedIds.size} selected
            </span>
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={selectAll}>
              Select all ({filtered.length})
            </Button>
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={deselectAll}>
              Deselect
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => setRecategorizeOpen(true)}
            >
              <Tag className="w-3.5 h-3.5" />
              Re-categorize
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={handleBulkDelete}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete ({selectedIds.size})
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={needsReview ? 'Search review entries' : compactList ? 'Search this cycle' : 'Search transactions'}
                aria-label={needsReview ? 'Search review entries' : compactList ? 'Search this cycle' : 'Search transactions'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 max-md:h-11 max-md:rounded-full max-md:bg-card"
              />
            </div>
            <Button
              type="button"
              variant={activeFilterCount > 0 ? 'secondary' : 'outline'}
              className={`relative h-11 shrink-0 gap-1.5 sm:hidden ${activeFilterCount > 0 ? '' : 'bg-card'}`}
              aria-label={`Filter transactions${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ''}`}
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filter
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-2xs text-primary-foreground">
                  {activeFilterCount}
                </span>
              )}
            </Button>
            <Tabs value={filterType} onValueChange={setFilterType} className="hidden w-auto sm:block">
              <TabsList className="w-full group-data-horizontal/tabs:h-12 sm:w-auto" aria-label="Transaction type">
                <TabsTrigger value="all" className="flex-1 px-3 sm:flex-none">All</TabsTrigger>
                <TabsTrigger value="income" className="flex-1 px-3 sm:flex-none">Income</TabsTrigger>
                <TabsTrigger value="expense" className="flex-1 px-3 sm:flex-none">Expense</TabsTrigger>
                <TabsTrigger value="transfer" className="flex-1 px-3 sm:flex-none">Transfer</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        )}

        {/* Templates strip */}
        {(templatesLoadState === 'error' || templatesLoadState === 'stale-error') && (
          <InlineLoadError
            message={templatesErrorMessage(templatesLoadState === 'stale-error') ?? ''}
            onRetry={() => void refetchTemplates()}
          />
        )}
        {templates.length > 0 && (
          <div className="space-y-1.5">
            <button
              type="button"
              className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
              aria-expanded={templatesOpen}
              onClick={() => setTemplatesOpen((open) => !open)}
            >
              <span className="flex items-center gap-1.5"><Bookmark className="size-3.5" />Quick add</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${templatesOpen ? 'rotate-180' : ''}`} />
            </button>
            {templatesOpen && <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
              {templates.map((tmpl) => (
                <InteractiveRow
                  as="div"
                  key={tmpl.id}
                  aria-label={`Use ${tmpl.name} template`}
                  className="group relative flex-none flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 cursor-pointer hover:border-primary/40 hover:bg-surface-hover transition-colors select-none focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  onActivate={() => handleUseTemplate(tmpl.id)}
                >
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-medium truncate max-w-30">{tmpl.name}</span>
                    <span className={`text-2xs ${TRANSACTION_TYPE_COLOR[tmpl.values.type]}`}>
                      {tmpl.values.type === 'income' ? '+' : tmpl.values.type === 'expense' ? MINUS : ''}
                      {formatCurrency(tmpl.values.amount, tmpl.values.currency)}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="absolute -top-1.5 -right-1.5 hidden group-hover:flex items-center justify-center w-4 h-4 rounded-full bg-muted border border-border text-muted-foreground hover:text-destructive"
                    onClick={(e) => { e.stopPropagation(); void deleteTemplate(tmpl.id, tmpl.name) }}
                    aria-label={`Remove ${tmpl.name} template`}
                  >
                    <X className="size-3.5" />
                  </button>
                </InteractiveRow>
              ))}
            </div>}
          </div>
        )}

        {/* View controls row */}
        {/* The phone's Add is the FAB (M-03), so Import and Add are desktop-only. */}
        <div className="hidden flex-wrap items-center justify-between gap-x-3 gap-y-2 sm:flex">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => setPref('txView', prefs.txView === 'grouped' ? 'flat' : 'grouped')}
              title={prefs.txView === 'grouped' ? 'Switch to flat view' : 'Switch to grouped view'}
            >
              {prefs.txView === 'grouped' ? <LayoutList className="w-3.5 h-3.5" /> : <AlignJustify className="w-3.5 h-3.5" />}
              <span>{prefs.txView === 'grouped' ? 'Grouped' : 'Flat'}</span>
            </Button>
            <span
              className="inline-flex items-center gap-1 text-2xs text-muted-foreground border border-border rounded px-1.5 py-0.5 select-none"
              title="Keyboard shortcuts: N = new transaction"
            >
              <Keyboard className="size-3.5" />N
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={selectMode ? 'secondary' : 'ghost'}
              size="sm"
              className="gap-1.5 text-xs"
              onClick={toggleSelectMode}
            >
              {selectMode ? (
                <CheckSquare className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              <span>Select</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-2 max-md:hidden"
              onClick={() => setImportOpen(true)}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </Button>
            <TransactionKindMenu
              onQuickLog={layout?.openQuickLog}
              onCaptureReceipt={layout?.openReceiptCapture}
              onSelect={(kind) => {
                setTemplateDefaults(undefined)
                setFormError(null)
                setTransactionKind(kind)
                setCreateOpen(true)
              }}
              trigger={
                <Button className="gap-2 max-md:hidden" size="sm">
                  <Plus className="w-4 h-4" />Add transaction
                </Button>
              }
            />
          </div>
        </div>

        <div className="hidden md:block">
          <Button type="button" variant={needsReview ? 'secondary' : 'outline'} size="sm"
            aria-pressed={needsReview} onClick={() => setReviewMode(!needsReview)}>
            Needs review
          </Button>
        </div>

        {/* Tag filter chips */}
        {allTags.length > 0 && (
          <div className="hidden flex-wrap gap-1.5 sm:flex">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTagFilter(activeTagFilter === tag ? null : tag)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-medium transition-colors ${
                  activeTagFilter === tag
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background text-muted-foreground border-border hover:border-primary/40'
                }`}
              >
                <Tag className="size-3.5" />{tag}
              </button>
            ))}
            {activeTagFilter && (
              <button
                type="button"
                onClick={() => setActiveTagFilter(null)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />Clear
              </button>
            )}
          </div>
        )}

        <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] rounded-t-xl">
            <SheetHeader>
              <SheetTitle>Activity filters</SheetTitle>
              <SheetDescription className="sr-only">Choose what appears in the transaction list.</SheetDescription>
            </SheetHeader>
            <div className="space-y-5 overflow-y-auto px-4 pb-2">
              <div className="space-y-2">
                <Label>Transaction type</Label>
                <Tabs value={filterType} onValueChange={setFilterType}>
                  <TabsList className="grid w-full grid-cols-4" aria-label="Transaction type">
                    <TabsTrigger value="all">All</TabsTrigger>
                    <TabsTrigger value="income">Income</TabsTrigger>
                    <TabsTrigger value="expense">Expense</TabsTrigger>
                    <TabsTrigger value="transfer">Transfer</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {allTags.length > 0 && (
                <div className="space-y-2">
                  <Label>Tag</Label>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant={activeTagFilter === null ? 'secondary' : 'outline'} onClick={() => setActiveTagFilter(null)}>All tags</Button>
                    {allTags.map((tag) => (
                      <Button key={tag} size="sm" variant={activeTagFilter === tag ? 'secondary' : 'outline'} onClick={() => setActiveTagFilter(tag)}>
                        {tag}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label>List view</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant={prefs.txView === 'grouped' ? 'secondary' : 'outline'} onClick={() => setPref('txView', 'grouped')}>
                    <LayoutList /> Grouped
                  </Button>
                  <Button variant={prefs.txView === 'flat' ? 'secondary' : 'outline'} onClick={() => setPref('txView', 'flat')}>
                    <AlignJustify /> Flat
                  </Button>
                </div>
              </div>
            </div>
            <SheetFooter>
              <Button onClick={() => setFiltersOpen(false)}>Show {filtered.length} transaction{filtered.length === 1 ? '' : 's'}</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>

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
          <div className="space-y-2">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 bg-skeleton-page" />)}</div>
        ) : transactions.length === 0 && needsReview ? (
          draftLoadState === 'empty' ? (
            <EmptyState icon={CheckSquare} title="No transactions need review"
              action={<Button variant="outline" size="sm" onClick={() => setReviewMode(false)}>Show all activity</Button>} />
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
                <Button variant="outline" size="sm" className="gap-2" onClick={() => setImportOpen(true)}>
                  <Upload className="w-3.5 h-3.5" />Import CSV
                </Button>
                <TransactionKindMenu
                  onQuickLog={layout?.openQuickLog}
                  onCaptureReceipt={layout?.openReceiptCapture}
                  onSelect={(kind) => {
                    setTemplateDefaults(undefined)
                    setFormError(null)
                    setTransactionKind(kind)
                    setCreateOpen(true)
                  }}
                  trigger={
                    <Button size="sm" className="gap-2">
                      <Plus className="w-3.5 h-3.5" />Add transaction
                    </Button>
                  }
                />
              </>
            }
          />
        ) : cycleOnly.length === 0 ? (
          <EmptyState
            icon={ArrowLeftRight}
            title={`No transactions in ${cycleDateLabel(cycleRange.start)} – ${cycleDateLabel(cycleRange.end)}`}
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
              needsReview ? 'all review dates' : `${cycleDateLabel(cycleRange.start)} – ${cycleDateLabel(cycleRange.end)}`,
            )}
            action={
              <Button variant="outline" size="sm" onClick={clearActivityFilters}>
                Show all {cycleOnly.length}
              </Button>
            }
          />
        ) : prefs.txView === 'flat' || amountSorted ? (
          <ResultBarLayout bar={resultBar}>
            {compactList ? (
              <DayCard>{flatSorted.slice(0, rendered).map(renderRow)}</DayCard>
            ) : tableList ? (
              <TableSurface>{flatSorted.slice(0, rendered).map(renderRow)}</TableSurface>
            ) : (
              <div className="space-y-1">{flatSorted.slice(0, rendered).map(renderRow)}</div>
            )}
            <WindowFooter rendered={rendered} total={filtered.length} compact={compactList || tableList} sentinelRef={sentinelRef} />
          </ResultBarLayout>
        ) : (
          <ResultBarLayout bar={resultBar}>
            <TransactionDayList groups={sliceGroups(grouped, rendered)} renderRow={renderRow} compact={compactList} table={tableList} />
            <WindowFooter rendered={rendered} total={filtered.length} compact={compactList || tableList} sentinelRef={sentinelRef} />
          </ResultBarLayout>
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
              <DialogTitle className="flex items-center gap-2">
                <Tag className="w-4 h-4" />
                Re-categorize {selectedIds.size} transaction{selectedIds.size !== 1 ? 's' : ''}
              </DialogTitle>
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
              <DialogTitle className="flex items-center gap-2">
                <Bookmark className="w-4 h-4" />Save as Template
              </DialogTitle>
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
      {showMonthJump && !amountSorted && !needsReview && <MonthRail months={months} activeKey={selectedMonth} onPick={jumpToMonth} footer={<FilterTopCategories transactions={filtered} baseCurrency={baseCurrency} rateTable={rateTable} />} />}
    </div>
  )
}
