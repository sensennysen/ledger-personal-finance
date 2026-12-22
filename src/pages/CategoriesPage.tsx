import React, { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Check, Ellipsis, GripVertical, Plus, Smile, Tag, Zap } from 'lucide-react'
import EmojiPicker, { EmojiStyle, Theme } from 'emoji-picker-react'
import { useNotify } from '@/contexts/notificationState'
import { useCategories } from '@/hooks/useCategories'
import { useTransactionRules } from '@/hooks/useTransactionRules'
import { useCategoryUsage } from '@/hooks/useCategoryUsage'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useAuth } from '@/contexts/AuthContext'
import { useCycle } from '@/contexts/cycleState'
import { CategoryDetail } from '@/components/categories/CategoryDetail'
import { CategoryOrder, CategoryTable, UnusedCategories } from '@/components/categories/CategoryTable'
import { RulesDialog } from '@/components/categories/RulesDialog'
import { PageActions, PageSwitch, PhoneActions } from '@/components/layout/PageActions'
import { Button } from '@/components/ui/button'
import { CategoryIcon, CategoryLabel } from '@/components/ui/category-icon'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { SkeletonCard, SkeletonText } from '@/components/ui/skeleton'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ColorPicker } from '@/components/ui/color-picker'
import { getCurrentCycleMonthKey, getCustomMonthRange } from '@/lib/utils'
import { buildCategoryUsage, deleteCostSentence, unusedCategoryIds, type CategoryUsageRow } from '@/lib/categoryUsage'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'
import { resolveLoadState } from '@/lib/loadState'
import type { Category } from '@/types'
import { SWATCHES } from '@/lib/swatches'
import { Switch } from '@/components/ui/switch'
import { clashSentence, findNameClash } from '@/lib/categoryNames'
import { mergeSubsetOrder } from '@/lib/reorder'
import { budgetNote, mergedSentence, mergeSentence, mergeTargets, type MergePreview } from '@/lib/categoryMerge'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'

const DEFAULT_CATEGORY_ICON = '\u{1F3F7}\uFE0F'
const schema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  type: z.enum(['income', 'expense', 'both']),
  color: z.string(),
  icon: z.string(),
  counts_as_salary: z.boolean(),
})

type FormValues = z.infer<typeof schema>

function CategoryForm({
  defaultValues,
  onSubmit,
  onClose,
}: {
  defaultValues?: Partial<FormValues>
  onSubmit: (values: FormValues) => Promise<void>
  onClose: () => void
}) {
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false)

  const form = useForm<FormValues, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      type: 'expense',
      color: SWATCHES[0],
      icon: DEFAULT_CATEGORY_ICON,
      counts_as_salary: false,
      ...defaultValues,
    },
  })
  // Salary is income: an expense-only category can't count as salary (LED-236).
  const canCountAsSalary = useWatch({ control: form.control, name: 'type' }) !== 'expense'

  React.useEffect(() => {
    const currentIcon = form.getValues('icon')
    if (!currentIcon) {
      form.setValue('icon', DEFAULT_CATEGORY_ICON, { shouldDirty: false, shouldTouch: false })
    }
  }, [form])

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => onSubmit({ ...values, counts_as_salary: canCountAsSalary && values.counts_as_salary }))}
        className="space-y-4"
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category name</FormLabel>
              <FormControl><Input placeholder="e.g. Groceries" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Type</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue>
                      {field.value === 'expense' ? 'Expense' : field.value === 'income' ? 'Income' : 'Both'}
                    </SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="expense">Expense</SelectItem>
                  <SelectItem value="income">Income</SelectItem>
                  <SelectItem value="both">Both</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        {canCountAsSalary && (
          <FormField
            control={form.control}
            name="counts_as_salary"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel className="cursor-pointer">Counts as salary</FormLabel>
                  <p className="text-xs text-muted-foreground">13th month pay counts income in this category as basic salary.</p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />
        )}
        <FormField
          control={form.control}
          name="icon"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Icon</FormLabel>
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-md border border-border bg-muted text-xl">
                  <CategoryIcon icon={field.value} className="size-6 text-xl [&_svg]:size-5" />
                </span>
                <Popover open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}>
                  <FormControl>
                    <PopoverTrigger render={
                      <Button type="button" variant="outline" >
                        <Smile />
                        Choose emoji
                      </Button>
                    } />
                  </FormControl>
                  <PopoverContent
                    align="start"
                    sideOffset={8}
                    className="w-[min(calc(100vw-2rem),20rem)] max-w-[calc(100vw-2rem)] overflow-hidden border-0 p-0 shadow-xl"
                  >
                    <EmojiPicker
                      onEmojiClick={(emoji) => {
                        field.onChange(emoji.emoji)
                        setEmojiPickerOpen(false)
                      }}
                      emojiStyle={EmojiStyle.NATIVE}
                      theme={Theme.AUTO}
                      width="100%"
                      height={380}
                      skinTonesDisabled
                      previewConfig={{ showPreview: false }}
                      searchPlaceholder="Search emoji"
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="color"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Color</FormLabel>
              <FormControl>
                <ColorPicker
                  value={field.value}
                  onChange={field.onChange}
                  palette={SWATCHES}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="flex gap-2 justify-end pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving…' : 'Save category'}
          </Button>
        </div>
      </form>
    </Form>
  )
}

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
  const { categories, loading, error, errorDetail, refetch, createCategory, updateCategory, deleteCategory, updateCategoryOrder, previewMerge, mergeCategory } = useCategories()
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
  // From xl the detail sits beside the table; below it, it opens in a sheet.
  const beside = useMediaQuery('(min-width: 1280px)')
  const phone = useMediaQuery('(max-width: 767px)')
  const currency = profile?.default_currency ?? 'USD'
  // "This cycle" is today's cycle: the Categories header has no stepper to move it.
  const cycleRange = useMemo(() => getCustomMonthRange(getCurrentCycleMonthKey(startDay), startDay), [startDay])
  const usage = useMemo(
    () => buildCategoryUsage(usageData.txs, cycleRange, currency),
    [usageData.txs, cycleRange, currency],
  )

  const handleCreate = async (values: FormValues) => {
    if (findNameClash(values.name, categories)) { setFormError(clashSentence('category', values.name)); return }
    const { error, errorDetail } = await createCategory(values)
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    setCreateOpen(false)
  }

  const handleEdit = async (values: FormValues) => {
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
              <CategoryTable
                rows={rows}
                total={usageData.usable ? usage.totals[side] : 0}
                currency={currency}
                label={activeTab === 'income' ? 'Income categories, largest first' : 'Expense categories, largest first'}
                selectedId={detailCategory?.id ?? null}
                onSelect={(category) => setSelectedCategoryId(category.id)}
              />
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

      <Dialog open={createOpen} onOpenChange={(open) => { setCreateOpen(open); if (!open) setFormError(null) }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add category</DialogTitle></DialogHeader>
          <FormError error={formError} />
          <CategoryForm onSubmit={handleCreate} onClose={() => { setCreateOpen(false); setFormError(null) }} />
        </DialogContent>
      </Dialog>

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
              defaultValues={editCategory as Partial<FormValues>}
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
