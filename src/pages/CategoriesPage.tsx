import { useMemo, useState } from 'react'
import { Check, Ellipsis, GripVertical, Plus, Tag, Zap } from 'lucide-react'
import { useNotify } from '@/contexts/notificationState'
import { useCategories } from '@/hooks/useCategories'
import { useTransactionRules } from '@/hooks/useTransactionRules'
import { useCategoryUsage } from '@/hooks/useCategoryUsage'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useAuth } from '@/contexts/AuthContext'
import { useCycle } from '@/contexts/cycleState'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { AddCategoryDialog } from '@/components/categories/AddCategoryDialog'
import { CategoryDetail } from '@/components/categories/CategoryDetail'
import { CategoryForm } from '@/components/categories/CategoryForm'
import { CategoryOrder, CategoryTable, UnusedCategories } from '@/components/categories/CategoryTable'
import { RulesDialog } from '@/components/categories/RulesDialog'
import { PageActions, PageSwitch, PhoneActions } from '@/components/layout/PageActions'
import { Button } from '@/components/ui/button'
import { CategoryLabel } from '@/components/ui/category-icon'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { SkeletonCard, SkeletonText } from '@/components/ui/skeleton'
import { getCurrentCycleMonthKey, getCustomMonthRange } from '@/lib/utils'
import { buildCategoryUsage, deleteCostSentence, unusedCategoryIds, type CategoryUsageRow } from '@/lib/categoryUsage'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'
import { resolveLoadState } from '@/lib/loadState'
import type { Category } from '@/types'
import type { CategoryFormValues } from '@/lib/categorySchema'
import { clashSentence, findNameClash } from '@/lib/categoryNames'
import { mergeSubsetOrder } from '@/lib/reorder'
import { budgetNote, mergedSentence, mergeSentence, mergeTargets, type MergePreview } from '@/lib/categoryMerge'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'

// Merge into… (LED-239, design 8a item 6). One rpc moves everything and deletes the source;
// the confirmation first reads what will move so the user sees the counts.
function MergeCategoryDialog({
  source,
  targets,
  previewMerge,
  onConfirm,
  onClose,
}: {
  source: Category
  targets: Category[]
  previewMerge: (sourceId: string, targetId: string) => Promise<{ preview: MergePreview | null; error: string | null }>
  /** Runs the merge; a failure is reported on the notification surface with Retry. */
  onConfirm: (target: Category) => Promise<void>
  onClose: () => void
}) {
  const { isOnline } = useNetworkStatus()
  const [targetId, setTargetId] = useState('')
  const [preview, setPreview] = useState<{ targetId: string; data: MergePreview | null; error: string | null } | null>(null)
  const [merging, setMerging] = useState(false)
  const target = targets.find((category) => category.id === targetId) ?? null
  const current = preview && preview.targetId === targetId ? preview : null

  const choose = async (id: string) => {
    setTargetId(id)
    if (!id) return
    const result = await previewMerge(source.id, id)
    setPreview({ targetId: id, data: result.preview, error: result.error })
  }

  const merge = async () => {
    if (!target) return
    setMerging(true)
    await onConfirm(target)
    setMerging(false)
  }

  const note = current?.data && target ? budgetNote(current.data.budgets, current.data.targetActiveBudgets, target.name) : null
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !merging) onClose() }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Merge {source.name} into…</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <Select value={targetId} onValueChange={(value) => void choose(value ?? '')}>
            <SelectTrigger aria-label="Category to merge into">
              <SelectValue>
                {(value: string | null) => {
                  const chosen = targets.find((category) => category.id === value)
                  return chosen ? <CategoryLabel icon={chosen.icon} name={chosen.name} /> : 'Choose a category'
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {targets.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  <CategoryLabel icon={category.icon} name={category.name} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!isOnline ? (
            <p className="text-sm text-muted-foreground">Connect to the internet to merge categories.</p>
          ) : !target ? (
            <p className="text-sm text-muted-foreground">
              Everything in {source.name} moves to the category you choose, then {source.name} is deleted.
            </p>
          ) : !current ? (
            <p className="text-sm" aria-busy="true"><SkeletonText className="w-64" /></p>
          ) : current.error ? (
            <InlineLoadError message={`Couldn't count what would move. ${current.error}`} onRetry={() => void choose(targetId)} />
          ) : current.data ? (
            <div className="space-y-1.5 text-sm" aria-live="polite">
              <p>{mergeSentence(current.data, source.name, target.name)}</p>
              {note && <p className="text-muted-foreground">{note}</p>}
              <p className="text-muted-foreground">This can't be undone.</p>
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose} disabled={merging}>Cancel</Button>
          <Button onClick={() => void merge()} disabled={!isOnline || !current?.data || merging}>
            {merging ? 'Merging…' : 'Merge'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function CategoriesPage() {
  const notify = useNotify()
  const { categories, loading, error, errorDetail, refetch, updateCategory, deleteCategory, updateCategoryOrder, previewMerge, mergeCategory } = useCategories()
  const loadState = resolveLoadState({ loading, error, hasData: categories.length > 0 })
  const [createOpen, setCreateOpen] = useState(false)
  const [editCategory, setEditCategory] = useState<Category | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null)
  const [formError, setFormError] = useState<FormErrorValue>(null)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'expense' | 'income' | 'unused'>('expense')
  const [ordering, setOrdering] = useState(false)
  const [mergeSource, setMergeSource] = useState<Category | null>(null)
  const [rulesOpen, setRulesOpen] = useState(false)
  // Rules load with the page: each category's detail lists its own.
  const rulesData = useTransactionRules(true)
  const { rules, loading: rulesLoading, error: rulesError, refetch: refetchRules } = rulesData
  const { profile } = useAuth()
  const { startDay } = useCycle()
  const usageData = useCategoryUsage()
  const { table: rateTable, loading: ratesLoading } = useExchangeRates()
  // From xl the detail sits beside the table; below it, it opens in a sheet.
  const beside = useMediaQuery('(min-width: 1280px)')
  const phone = useMediaQuery('(max-width: 767px)')
  const currency = profile?.default_currency ?? 'USD'
  // "This cycle" is today's cycle: the Categories header has no stepper to move it.
  const cycleRange = useMemo(() => getCustomMonthRange(getCurrentCycleMonthKey(startDay), startDay), [startDay])
  const usage = useMemo(
    () => buildCategoryUsage(usageData.txs, cycleRange, currency, rateTable),
    [usageData.txs, cycleRange, currency, rateTable],
  )

  const handleEdit = async (values: CategoryFormValues) => {
    if (!editCategory) return
    if (findNameClash(values.name, categories, editCategory)) { setFormError(clashSentence('category', values.name)); return }
    const { error, errorDetail } = await updateCategory(editCategory.id, values)
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    setEditCategory(null)
  }

  const expenseCategories = categories.filter((c) => c.type === 'expense' || c.type === 'both')
  const incomeCategories = categories.filter((c) => c.type === 'income' || c.type === 'both')
  // Unused needs the usage read; until it succeeds the tab has nothing honest to list.
  const unusedIds = usageData.usable ? new Set(unusedCategoryIds(categories.map((c) => c.id), usage)) : null
  const unusedCategories = categories.filter((c) => unusedIds?.has(c.id))
  const tabCategories =
    activeTab === 'expense' ? expenseCategories : activeTab === 'income' ? incomeCategories : unusedCategories
  const side = activeTab === 'income' ? 'income' : 'expense'
  // A category's figures; a category the read did not see has none. Null until usage is available.
  const usageRow = (id: string): CategoryUsageRow | null =>
    usageData.usable
      ? usage.byCategory.get(id) ?? { txCount: 0, spend: { expense: 0, income: 0 }, bySubcategory: new Map() }
      : null
  // Largest first; categories with nothing this cycle keep the saved order under them.
  const rows = tabCategories
    .map((category) => {
      const row = usageRow(category.id)
      return { category, amount: row ? row.spend[side] : null, entries: row ? row.txCount : null, subcategories: usageData.subCounts.get(category.id) ?? 0 }
    })
    .sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0))
  const chosen = tabCategories.find((category) => category.id === selectedCategoryId) ?? null
  const detailCategory = chosen ?? (beside ? (activeTab === 'unused' ? tabCategories[0] : rows[0]?.category) ?? null : null)

  const saveOrder = async (visibleIds: string[]) => {
    const { error } = await updateCategoryOrder(mergeSubsetOrder(categories.map((category) => category.id), visibleIds))
    if (error) notify({ severity: 'failure', title: "Couldn't change the order", body: error })
  }

  const mergeHandler = (category: Category) =>
    mergeTargets(categories, category).length > 0 ? () => setMergeSource(category) : undefined

  const runMerge = async (source: Category, target: Category) => {
    const { error, result } = await mergeCategory(source.id, target.id)
    if (error || !result) {
      setMergeSource(null)
      notify({
        severity: 'failure',
        title: `Couldn't merge ${source.name}`,
        body: error ?? 'Try again.',
        action: { label: 'Retry', run: () => void runMerge(source, target) },
      })
      return
    }
    handleMerged(source, target, result)
  }

  const handleMerged = (source: Category, target: Category, result: MergePreview) => {
    setMergeSource(null)
    setSelectedCategoryId(target.id)
    void usageData.refetch()
    void refetchRules()
    notify({
      severity: 'success',
      title: `Merged ${source.name} into ${target.name}`,
      body: [
        mergedSentence(result, source.name, target.name),
        budgetNote(result.budgets, result.targetActiveBudgets, target.name)?.replace(' will have ', ' now has '),
      ].filter(Boolean).join(' '),
    })
  }

  const canReorder = categories.length > 1 && activeTab !== 'unused' && tabCategories.length > 1
  const detail = (category: Category, heading?: React.ElementType) => (
    <CategoryDetail
      key={category.id}
      category={category}
      row={usageRow(category.id)}
      side={side}
      total={usage.totals[side]}
      currency={currency}
      rules={rules}
      rulesLoading={rulesLoading}
      rulesError={rulesError}
      heading={heading}
      onEdit={() => setEditCategory(category)}
      onAllRules={() => setRulesOpen(true)}
      onMerge={mergeHandler(category)}
      onDelete={() => setDeleteTarget(category)}
    />
  )
  const reorderLabel = ordering ? <><Check />Done</> : <><GripVertical />Reorder</>

  return (
    <div className="page-shell space-y-4 py-4 md:space-y-5 md:pt-0 md:pb-8">
      <PageSwitch>
        <Tabs value={activeTab} onValueChange={(value) => { setActiveTab(value as typeof activeTab); setSelectedCategoryId(null); if (value === 'unused') setOrdering(false) }}>
          <TabsList className="max-md:w-full" aria-label="Category type">
            <TabsTrigger value="expense">Expenses {expenseCategories.length}</TabsTrigger>
            <TabsTrigger value="income">Income {incomeCategories.length}</TabsTrigger>
            <TabsTrigger value="unused">Unused {unusedIds ? unusedCategories.length : usageData.loading ? '…' : ''}</TabsTrigger>
          </TabsList>
        </Tabs>
      </PageSwitch>
      <PageActions desktopOnly>
        {/* Below lg the switch and three buttons leave no room for the page's name, so two lose their text. */}
        <Button variant="outline" title="Rules" onClick={() => setRulesOpen(true)}><Zap /><span className="max-lg:sr-only">Rules</span></Button>
        {canReorder && <Button variant="outline" aria-pressed={ordering} title={ordering ? 'Done' : 'Reorder'} onClick={() => setOrdering((on) => !on)}>
          {ordering ? <Check /> : <GripVertical />}<span className="max-lg:sr-only">{ordering ? 'Done' : 'Reorder'}</span>
        </Button>}
        <Button onClick={() => setCreateOpen(true)}><Plus />Add category</Button>
      </PageActions>
      <PhoneActions>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="More category actions" />}><Ellipsis /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem onClick={() => setRulesOpen(true)}><Zap />Rules</DropdownMenuItem>
            {canReorder && <DropdownMenuItem onClick={() => setOrdering((on) => !on)}>{reorderLabel}</DropdownMenuItem>}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="Add category" onClick={() => setCreateOpen(true)}><Plus /></Button>
      </PhoneActions>

      {loadState === 'stale-error' && (
        <InlineLoadError message="Couldn't refresh your categories. Showing what was last loaded." onRetry={() => void refetch()} />
      )}
      {usageData.error && (
        <InlineLoadError
          message={usageData.usable
            ? "Couldn't refresh usage. The amounts and counts shown may be out of date."
            : "Couldn't load usage, so amounts, counts and the Unused tab are hidden."}
          onRetry={() => void usageData.refetch()}
        />
      )}
      {rulesError && (
        <InlineLoadError message="Couldn't load your rules." onRetry={() => void refetchRules()} />
      )}
      {loadState === 'error' ? (
        <ErrorState title="Couldn't load your categories" description={error} detail={errorDetail} onRetry={() => void refetch()} />
      ) : loading ? (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" aria-busy="true" aria-label="Loading categories">
          <SkeletonCard rows={8} />
          <SkeletonCard rows={5} className="max-xl:hidden" />
        </div>
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-3">
            {phone && ordering && <Button variant="outline" className="w-full" onClick={() => setOrdering(false)}><Check />Done</Button>}
            {activeTab === 'unused' && !unusedIds ? (
              usageData.loading
                ? <SkeletonCard rows={2} />
                : <EmptyState icon={Tag} title="Usage didn't load" description="Unused categories can't be listed without it" />
            ) : tabCategories.length === 0 ? (
              <EmptyState
                icon={Tag}
                title={activeTab === 'unused' ? 'Every category is in use' : `No ${activeTab} categories`}
                action={activeTab !== 'unused' && <Button onClick={() => setCreateOpen(true)}><Plus />Add category</Button>}
              />
            ) : activeTab === 'unused' ? (
              <UnusedCategories categories={tabCategories} selectedId={detailCategory?.id ?? null} onSelect={(category) => setSelectedCategoryId(category.id)} />
            ) : ordering ? (
              <CategoryOrder categories={tabCategories} onSave={(ids) => void saveOrder(ids)} />
            ) : (
              <>
                <CategoryTable
                  rows={rows}
                  total={usageData.usable ? usage.totals[side] : 0}
                  currency={currency}
                  label={activeTab === 'income' ? 'Income categories, largest first' : 'Expense categories, largest first'}
                  selectedId={detailCategory?.id ?? null}
                  onSelect={(category) => setSelectedCategoryId(category.id)}
                />
                {!ratesLoading && <UnratedCurrencyNotice currencies={usage.unrated} subject="entries" />}
              </>
            )}
          </div>
          {beside && detailCategory && (
            <aside aria-label="Category detail" className="sticky top-0 rounded-xl border border-border bg-card p-6">{detail(detailCategory)}</aside>
          )}
        </div>
      )}

      <Sheet open={!beside && chosen !== null} onOpenChange={(open) => { if (!open) setSelectedCategoryId(null) }}>
        <SheetContent
          side={phone ? 'bottom' : 'right'}
          className={phone ? 'max-h-[85dvh] overflow-y-auto rounded-t-4xl p-4 pt-14 pb-[calc(1rem+env(safe-area-inset-bottom))]' : 'w-100 overflow-y-auto p-6 pt-14 sm:max-w-100'}
        >
          {!beside && chosen && detail(chosen, SheetTitle)}
        </SheetContent>
      </Sheet>

      <AddCategoryDialog open={createOpen} onOpenChange={setCreateOpen} />

      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete category?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget && deleteCostSentence(deleteTarget.name, usageRow(deleteTarget.id)?.txCount ?? null, usageData.usable ? usageData.subCounts.get(deleteTarget.id) ?? 0 : null)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleteTarget) return
                setDeleteTarget(null)
                const { error } = await deleteCategory(deleteTarget.id)
                if (error) notify({ severity: 'failure', title: "Couldn't delete the category", body: error })
                else setSelectedCategoryId(null)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {mergeSource && (
        <MergeCategoryDialog
          source={mergeSource}
          targets={mergeTargets(categories, mergeSource)}
          previewMerge={previewMerge}
          onConfirm={(target) => runMerge(mergeSource, target)}
          onClose={() => setMergeSource(null)}
        />
      )}

      <Dialog open={!!editCategory} onOpenChange={(o) => { if (!o) { setEditCategory(null); setFormError(null) } }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit category</DialogTitle></DialogHeader>
          <FormError error={formError} />
          {editCategory && (
            <CategoryForm
              defaultValues={editCategory as Partial<CategoryFormValues>}
              onSubmit={handleEdit}
              onClose={() => { setEditCategory(null); setFormError(null) }}
            />
          )}
        </DialogContent>
      </Dialog>

      <RulesDialog open={rulesOpen} onOpenChange={setRulesOpen} categories={categories} data={rulesData} />
    </div>
  )
}
