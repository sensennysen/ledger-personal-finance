import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CopyPlus, Ellipsis, Pencil, PiggyBank, Plus, Smile, Target, Trash2 } from 'lucide-react'
import EmojiPicker, { EmojiStyle, Theme } from 'emoji-picker-react'
import { useAuth } from '@/contexts/AuthContext'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { amountInCurrency } from '@/lib/exchangeRates'
import { goalContributionTotal } from '@/lib/goalContributions'
import { useBudgets } from '@/hooks/useBudgets'
import { getBudgetCycleRange } from '@/lib/budgetCycle'
import { budgetAllowance, canRollover, nextCycleOpensAt } from '@/lib/budgetRollover'
import { replayCarriedIn } from '@/lib/budgetHistory'
import { cycleDaysLeft, cycleMark, sortByUsage, summarizeBudgets } from '@/lib/budgetSummary'
import { lastCycleCandidates, spendByCategory } from '@/lib/budgetSuggestions'
import { BudgetSummaryCard } from '@/components/budgets/BudgetSummaryCard'
import { BudgetTable } from '@/components/budgets/BudgetTable'
import { BudgetHistory, PastCyclesCard } from '@/components/budgets/PastCyclesCard'
import { ConfirmDelete } from '@/components/budgets/ConfirmDelete'
import { GoalList } from '@/components/budgets/GoalList'
import { EntryTable } from '@/components/transactions/EntryTable'
import { PageActions, PageSwitch, PhoneActions } from '@/components/layout/PageActions'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { formatDateRange } from '@/lib/entryDate'
import { MINUS } from '@/lib/netSign'
import { AddFromLastCycleDialog } from '@/components/budgets/AddFromLastCycleDialog'
import { deficitSettingLabel } from '@/lib/overspending'
import { useDeficitBehaviour } from '@/hooks/useDeficitBehaviour'
import { goalPace, goalStatus } from '@/lib/goalPace'
import { useCycle } from '@/contexts/cycleState'
import { useNotify } from '@/contexts/notificationState'
import { useTransactions } from '@/hooks/useTransactions'
import { useSavingsGoals, type GoalWithContributions } from '@/hooks/useSavingsGoals'
import { useCategories } from '@/hooks/useCategories'
import { useSubcategories } from '@/hooks/useSubcategories'
import { CURRENCIES } from '@/types'
import { formatCurrency, getLocalDateString } from '@/lib/utils'
import { DEFAULT_CURRENCY } from '@/constants/accounts'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton, SkeletonCard } from '@/components/ui/skeleton'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { RefreshingRegion } from '@/components/ui/refreshing-region'
import { resolveLoadState } from '@/lib/loadState'
import { Textarea } from '@/components/ui/textarea'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { Budget, SavingsGoal } from '@/types'
import { CategoryLabel } from '@/components/ui/category-icon'

// --- Budget form ---

const budgetSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  category_id: z.string().min(1, 'Category is required'),
  /** One subcategory to track; null tracks every expense in the category. */
  subcategory_id: z.string().nullable(),
  amount: z.coerce.number().positive('Amount must be positive'),
  currency: z.string().min(1),
  period: z.enum(['weekly', 'monthly', 'quarterly', 'yearly']),
  start_date: z.string().min(1),
  end_date: z.string().nullable(),
  rollover_enabled: z.boolean().default(false),
})

type BudgetFormInput = z.input<typeof budgetSchema>
type BudgetFormValues = z.output<typeof budgetSchema>

const BUDGET_PERIOD_LABELS: Record<BudgetFormValues['period'], string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

const getCurrencyLabel = (value: string | null | undefined) => value ?? 'Select currency'
const WHOLE_CATEGORY_VALUE = '__whole_category__'
const formatCycleDay = (date: string) =>
  new Date(date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

const DEFAULT_GOAL_ICON = '\u{1F3AF}'
const DEFAULT_EMOJI_PLACEHOLDER = '\u{1F600}'

function BudgetForm({
  defaultValues,
  current,
  onSubmit,
  onClose,
}: {
  defaultValues?: Partial<BudgetFormValues>
  /** The saved budget with this cycle's figures, when editing. */
  current?: Budget
  onSubmit: (values: BudgetFormValues) => Promise<void>
  onClose: () => void
}) {
  const { categories } = useCategories()
  const today = getLocalDateString()

  const form = useForm<BudgetFormInput, unknown, BudgetFormValues>({
    resolver: zodResolver(budgetSchema),
    defaultValues: {
      name: '',
      category_id: '',
      subcategory_id: null,
      amount: 0,
      currency: DEFAULT_CURRENCY,
      period: 'monthly',
      start_date: today,
      end_date: null,
      rollover_enabled: false,
      ...defaultValues,
    },
  })

  const period = useWatch({ control: form.control, name: 'period' })
  const [categoryId, subcategoryId] = useWatch({ control: form.control, name: ['category_id', 'subcategory_id'] })
  const { subcategories } = useSubcategories(categoryId || null)
  const rolloverAllowed = canRollover(period)
  const { selectedMonth, startDay } = useCycle()
  const cycle = getBudgetCycleRange(period, selectedMonth, startDay)
  const deficitBehaviour = useDeficitBehaviour()

  const [watchedAmount, rolloverEnabled, watchedCurrency] = useWatch({
    control: form.control,
    name: ['amount', 'rollover_enabled', 'currency'],
  })
  const rolloverOn = rolloverAllowed && rolloverEnabled === true
  const savedRolloverOn = !!current && current.rollover_enabled && canRollover(current.period)
  const savedCarriedIn = savedRolloverOn ? current.rollover_amount ?? 0 : 0
  // The same replay the list used, run with the amount and switch as edited, so the
  // form and the list show one figure. Without the period spends (a cache from before
  // they were kept) the saved figure stands and the note below says so.
  const periodSpends = current?.period_spends
  const canReplay = !!periodSpends && !!deficitBehaviour
  const carriedIn = canReplay
    ? replayCarriedIn(periodSpends, Number(watchedAmount) || 0, rolloverOn, deficitBehaviour)
    : savedCarriedIn
  const allowance = budgetAllowance(Number(watchedAmount) || 0, carriedIn, rolloverOn)
  const allowanceStale = !canReplay && !!current && (rolloverOn !== savedRolloverOn || allowance.base !== current.amount)

  const spent = current?.spent ?? 0
  const savedEffective = current ? current.effective_amount ?? current.amount : 0
  const overBy = current ? spent - savedEffective : 0
  const opensAt = current && deficitBehaviour
    ? nextCycleOpensAt(current.amount, savedCarriedIn, spent, savedRolloverOn, deficitBehaviour)
    : null
  const rolloverHelp = !rolloverAllowed
    ? 'Only monthly budgets carry a balance. On any other period this setting has no effect.'
    : deficitBehaviour === 'carry'
      ? "Underspend is added to next period's limit, and overspend is subtracted from it. The balance builds up across periods."
      : deficitBehaviour === 'reset'
        ? "Underspend is added to next period's limit. Overspend isn't subtracted: your setting is Start the next cycle fresh."
        : "Underspend is added to next period's limit."
  const initialPeriod = defaultValues?.period ?? 'monthly'

  // Only clear the flag when the user moves a budget off monthly in this edit;
  // untouched legacy non-monthly rows keep their stored value.
  const handleValidSubmit = (values: BudgetFormValues) =>
    onSubmit(
      values.period !== initialPeriod && !canRollover(values.period)
        ? { ...values, rollover_enabled: false }
        : values,
    )

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleValidSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Budget name</FormLabel>
              <FormControl><Input placeholder="e.g. Monthly Food Budget" {...field} /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="category_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select
                onValueChange={(value) => {
                  field.onChange(value)
                  // A subcategory belongs to one category, so a new category starts on the whole of it.
                  form.setValue('subcategory_id', null)
                }}
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category">
                      {(value: string) => {
                        const cat = categories.find((c) => c.id === value)
                        return cat ? <CategoryLabel icon={cat.icon} name={cat.name} /> : 'Select category'
                      }}
                    </SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categories.filter((c) => c.type === 'expense' || c.type === 'both').map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      <CategoryLabel icon={c.icon} name={c.name} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        {/* Shown once the category has subcategories, or while an edited budget's own is loading. */}
        {(subcategories.length > 0 || !!subcategoryId) && (
          <FormField
            control={form.control}
            name="subcategory_id"
            render={({ field }) => {
              const selectedSubcategory = subcategories.find((subcategory) => subcategory.id === field.value)
              const selectedName = selectedSubcategory?.name ?? (field.value && current?.subcategory_id === field.value ? current.subcategory?.name : undefined)
              return (
                <FormItem>
                  <FormLabel>
                    Subcategory <span className="font-normal text-muted-foreground">(optional)</span>
                  </FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(value === WHOLE_CATEGORY_VALUE ? null : value)}
                    value={field.value ?? WHOLE_CATEGORY_VALUE}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Whole category">
                          {field.value ? selectedName ?? 'Loading…' : 'Whole category'}
                        </SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={WHOLE_CATEGORY_VALUE}>Whole category</SelectItem>
                      {subcategories.map((subcategory) => (
                        <SelectItem key={subcategory.id} value={subcategory.id}>{subcategory.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    {field.value
                      ? 'Only expenses tagged with this subcategory count toward the budget.'
                      : 'Every expense in the category counts toward the budget.'}
                  </p>
                </FormItem>
              )
            }}
          />
        )}
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Budget amount</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={typeof field.value === 'number' || typeof field.value === 'string' ? field.value : ''}
                    onChange={(event) => field.onChange(event.target.value)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="currency"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Currency</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue>{getCurrencyLabel(field.value)}</SelectValue>
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.code}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="period"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Period</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue>{BUDGET_PERIOD_LABELS[field.value]}</SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {Object.entries(BUDGET_PERIOD_LABELS).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Runs <span className="font-medium text-foreground">{formatCycleDay(cycle.start)} – {formatCycleDay(cycle.end)}</span>
                {period === 'monthly' && startDay !== 1 && ', your pay cycle'}
              </p>
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="start_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Start date</FormLabel>
                <FormControl><Input type="date" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="end_date"
            render={({ field }) => (
              <FormItem>
                <FormLabel>End date (optional)</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    value={field.value ?? ''}
                    onChange={(e) => field.onChange(e.target.value || null)}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="rollover_enabled"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border p-3">
              <div className="space-y-0.5">
                <FormLabel className="cursor-pointer">
                  Roll over what is left
                </FormLabel>
                <p className="text-xs text-muted-foreground">{rolloverHelp}</p>
              </div>
              <FormControl>
                <Switch
                  checked={rolloverAllowed && field.value}
                  onCheckedChange={field.onChange}
                  disabled={!rolloverAllowed}
                />
              </FormControl>
            </FormItem>
          )}
        />
        {rolloverOn && (
          <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Base limit</p>
                <p className="font-medium tabular-nums">{formatCurrency(allowance.base, watchedCurrency)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Carried in</p>
                <p className={`font-medium tabular-nums ${allowance.carriedIn < 0 ? 'text-expense' : ''}`}>
                  {allowance.carriedIn > 0 ? '+' : allowance.carriedIn < 0 ? '−' : ''}{formatCurrency(Math.abs(allowance.carriedIn), watchedCurrency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Effective this period</p>
                <p className="font-medium tabular-nums">{formatCurrency(allowance.effective, watchedCurrency)}</p>
              </div>
            </div>
            {allowanceStale && (
              <p className="text-xs text-muted-foreground">Carried in is from your saved budget and updates after you save.</p>
            )}
          </div>
        )}
        {current && overBy > 0 && deficitBehaviour && opensAt !== null && (
          <div className="rounded-lg border border-destructive/30 p-3 space-y-2 text-sm">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">You went over this cycle</p>
                <p className="font-medium tabular-nums text-destructive">{formatCurrency(overBy, current.currency)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">This cycle</p>
                <p className="font-medium tabular-nums">{formatCurrency(savedEffective, current.currency)}</p>
                <p className="text-xs text-muted-foreground tabular-nums">{formatCurrency(spent, current.currency)} spent</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Next cycle opens at</p>
                <p className="font-medium tabular-nums">{formatCurrency(opensAt, current.currency)}</p>
                <p className="text-xs text-muted-foreground">{opensAt < current.amount ? 'reduced' : opensAt > current.amount ? 'plus carried surplus' : 'fresh start'}</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {savedRolloverOn
                ? <>Your setting is <strong className="text-foreground">{deficitSettingLabel(deficitBehaviour)}</strong>. </>
                : <>Rollover is off, so nothing carries into next cycle. </>}
              The {formatCurrency(overBy, current.currency)} appears in Reports → Overspending.{' '}
              <Link to="/settings#budgets" className="font-medium text-primary hover:underline">Change this setting</Link>
            </p>
          </div>
        )}
        <div className="flex gap-2 justify-end pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving…' : 'Save budget'}
          </Button>
        </div>
      </form>
    </Form>
  )
}

// --- Savings goal form ---

const formatTargetMonth = (deadline: string) =>
  new Date(deadline + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' })


const goalSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  target_amount: z.coerce.number().positive('Target must be positive'),
  current_amount: z.coerce.number().min(0).default(0),
  currency: z.string().min(1),
  deadline: z.string().nullable(),
  color: z.string().min(1),
  icon: z.string().min(1),
  notes: z.string().nullable(),
  is_completed: z.boolean().default(false),
})

type GoalFormInput = z.input<typeof goalSchema>
type GoalFormValues = z.output<typeof goalSchema>

function GoalForm({
  defaultValues,
  createdAt,
  onSubmit,
  onClose,
}: {
  defaultValues?: Partial<GoalFormValues>
  /** The saved goal's creation time; a new goal has no pace yet, so it shows no status. */
  createdAt?: string
  onSubmit: (values: GoalFormValues) => Promise<void>
  onClose: () => void
}) {
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false)

  const form = useForm<GoalFormInput, unknown, GoalFormValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      name: '',
      target_amount: 0,
      current_amount: 0,
      currency: DEFAULT_CURRENCY,
      deadline: null,
      color: '#6366f1',
      icon: DEFAULT_GOAL_ICON,
      notes: null,
      is_completed: false,
      ...defaultValues,
    },
  })

  const [watchedTarget, watchedSaved, watchedDeadline, watchedCurrency, watchedCompleted] = useWatch({
    control: form.control,
    name: ['target_amount', 'current_amount', 'deadline', 'currency', 'is_completed'],
  })
  const target = Number(watchedTarget) || 0
  const saved = Number(watchedSaved) || 0
  const pace = goalPace({ target, saved, deadline: watchedDeadline ?? null })
  const status = createdAt
    ? goalStatus({ target, saved, createdAt, deadline: watchedDeadline ?? null, isCompleted: Boolean(watchedCompleted) })
    : null

  React.useEffect(() => {
    const currentIcon = form.getValues('icon')
    if (!currentIcon) {
      form.setValue('icon', DEFAULT_GOAL_ICON, { shouldDirty: false, shouldTouch: false })
    }
  }, [form])

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Goal name</FormLabel>
                <FormControl><Input placeholder="e.g. Vacation Fund" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="icon"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Icon</FormLabel>
                <div className="flex items-center justify-end gap-2">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-xl">
                    {field.value || DEFAULT_EMOJI_PLACEHOLDER}
                  </div>
                  <Popover open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}>
                    <FormControl>
                      <PopoverTrigger render={
                        <Button type="button" variant="outline" className="h-10 gap-2 px-3">
                          <Smile className="h-4 w-4" />
                          Select
                        </Button>
                      } />
                    </FormControl>
                    <PopoverContent
                      align="end"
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
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="target_amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Target amount</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={typeof field.value === 'number' || typeof field.value === 'string' ? field.value : ''}
                    onChange={(event) => field.onChange(event.target.value)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="current_amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Saved so far</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    name={field.name}
                    ref={field.ref}
                    onBlur={field.onBlur}
                    value={typeof field.value === 'number' || typeof field.value === 'string' ? field.value : ''}
                    onChange={(event) => field.onChange(event.target.value)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="currency"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Currency</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue>{getCurrencyLabel(field.value)}</SelectValue>
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.code}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="deadline"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Target date (optional)</FormLabel>
                <FormControl>
                  <Input
                    type="date"
                    value={field.value ?? ''}
                    onChange={(e) => field.onChange(e.target.value || null)}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        </div>
        {target > 0 && (
          <div className="rounded-lg border bg-muted/40 p-3 space-y-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">What it takes</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {formatCurrency(saved, watchedCurrency)} of {formatCurrency(target, watchedCurrency)}, {Math.round(pace.pct)}%
              </span>
            </div>
            {status && (
              <div className="flex items-center gap-2">
                <span className={status.kind === 'on-track' ? 'font-medium' : 'font-medium text-warning'}>
                  {status.kind === 'on-track' ? 'On track' : `Behind by ${formatCurrency(status.by, watchedCurrency)}`}
                </span>
                <span className="text-xs text-muted-foreground">
                  {status.kind === 'on-track' ? 'At or ahead of' : 'Short of'} a steady pace to {formatTargetMonth(watchedDeadline!)}
                </span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Still needed</p>
                <p className="font-medium tabular-nums">{formatCurrency(pace.remaining, watchedCurrency)}</p>
              </div>
              <div>
                {pace.status === 'on-pace' && watchedDeadline ? (
                  <>
                    <p className="text-xs text-muted-foreground">Per month to hit {formatTargetMonth(watchedDeadline)}</p>
                    <p className="font-medium tabular-nums">{formatCurrency(pace.perMonth ?? 0, watchedCurrency)}</p>
                    <p className="text-xs text-muted-foreground">{pace.monthsLeft} month{pace.monthsLeft !== 1 ? 's' : ''} left</p>
                  </>
                ) : pace.status === 'overdue' ? (
                  <p className="text-xs text-destructive">The target date has passed. Pick a new one to see a monthly figure.</p>
                ) : pace.status === 'no-date' ? (
                  <p className="text-xs text-muted-foreground">Add a target date to see what to save each month.</p>
                ) : (
                  <p className="text-xs text-muted-foreground">Target reached</p>
                )}
              </div>
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Saved so far</span> is a number you keep. A transfer to a savings account doesn't change it.
        </p>
        <FormField
          control={form.control}
          name="notes"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Notes (optional)</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Why are you saving for this?"
                  className="resize-none h-20"
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value || null)}
                />
              </FormControl>
            </FormItem>
          )}
        />
        <div className="flex gap-2 justify-end pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving…' : 'Save goal'}
          </Button>
        </div>
      </form>
    </Form>
  )
}

// --- Contribution dialog ---

const contributionSchema = z.object({
  amount: z.coerce.number().positive('Amount must be positive'),
})

type ContributionInput = z.input<typeof contributionSchema>
type ContributionValues = z.output<typeof contributionSchema>

function ContributionDialog({
  goal,
  onClose,
  onSubmit,
}: {
  goal: SavingsGoal
  onClose: () => void
  onSubmit: (amount: number) => Promise<void>
}) {
  const form = useForm<ContributionInput, unknown, ContributionValues>({
    resolver: zodResolver(contributionSchema),
    defaultValues: { amount: 0 },
  })

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((v) => onSubmit(v.amount))} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{goal.name}</span> has {formatCurrency(goal.current_amount, goal.currency)} of {formatCurrency(goal.target_amount, goal.currency)}
        </p>
        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Amount ({goal.currency})</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="0.01"
                  name={field.name}
                  ref={field.ref}
                  onBlur={field.onBlur}
                  value={typeof field.value === 'number' || typeof field.value === 'string' ? field.value : ''}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Adding…' : 'Add money'}
          </Button>
        </div>
      </form>
    </Form>
  )
}

// --- A budget's entries ---

function BudgetTransactionsDialog({
  budget,
  transactions,
  loading,
  error,
  errorDetail,
  onRetry,
  periodRange,
  onEdit,
  onDelete,
}: {
  budget: Budget
  transactions: ReturnType<typeof useTransactions>['transactions']
  loading: boolean
  error: string | null
  errorDetail: string | null
  onRetry: () => void
  periodRange: { start: string; end: string }
  onEdit: () => void
  onDelete: () => void
}) {
  const { table: rateTable } = useExchangeRates()
  const total = transactions.reduce((sum, tx) => sum + (amountInCurrency(tx, budget.currency, rateTable) ?? 0), 0)
  const unrated = [
    ...new Set(transactions.filter((tx) => amountInCurrency(tx, budget.currency, rateTable) === null).map((tx) => tx.currency)),
  ].sort()
  const effective = budget.effective_amount ?? budget.amount
  const remaining = effective - total
  const loadState = resolveLoadState({ loading, error, hasData: transactions.length > 0 })

  // Spent/Left are derived from these rows, so a failed read must not show them as zero.
  if (loadState === 'error') {
    return <ErrorState title="Couldn't load these transactions" description={error} detail={errorDetail} onRetry={onRetry} />
  }

  return (
    <div className="space-y-4">
      {loadState === 'stale-error' && (
        <InlineLoadError message="Couldn't refresh these transactions. Showing what was last loaded." onRetry={onRetry} />
      )}
      <div>
        <p className="text-meta text-muted-foreground">
          {[budget.category?.name !== budget.name && budget.category?.name, budget.subcategory?.name, formatDateRange(periodRange.start, periodRange.end)].filter(Boolean).join(', ')}
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-3">
          {([['Spent', total], ['Limit', effective], [remaining < 0 ? 'Over' : 'Left', Math.abs(remaining)]] as const).map(([label, value]) => (
            <div key={label}>
              <dt className="text-meta text-muted-foreground">{label}</dt>
              <dd className={label === 'Over' ? 'money mt-1 font-medium text-expense' : 'money mt-1 font-medium'}>{formatCurrency(value, budget.currency)}</dd>
            </div>
          ))}
        </dl>
        <UnratedCurrencyNotice currencies={unrated} />
      </div>

      {loadState === 'loading' ? (
        <div className="space-y-2">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
      ) : transactions.length === 0 ? (
        <p className="rounded-lg border border-border p-4 text-ink-2">
          No expenses in this {budget.subcategory_id ? 'subcategory' : 'category'} between these dates
        </p>
      ) : (
        <EntryTable
          label={`${budget.name} transactions`}
          className="max-h-[45vh] overflow-y-auto rounded-lg border border-border"
          entries={transactions}
          density="compact"
          footer={{
            label: 'Total',
            count: `${transactions.length} ${transactions.length === 1 ? 'entry' : 'entries'}`,
            net: `${total > 0 ? MINUS : ''}${formatCurrency(Math.abs(total), budget.currency)}`,
          }}
        />
      )}
      <BudgetHistory budget={budget} />
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onDelete}><Trash2 />Delete</Button>
        <Button variant="outline" onClick={onEdit}><Pencil />Edit budget</Button>
      </div>
    </div>
  )
}

/** Transactions that name the goal. They are for reference: Saved so far is the user's own number. */
function LinkedTransactions({ goal }: { goal: GoalWithContributions }) {
  const { table: rateTable } = useExchangeRates()
  const linked = goal.linkedTransactions ?? []
  const contributed = goalContributionTotal(linked, goal.currency, rateTable)
  return (
    <div className="space-y-4">
      <p className="text-meta text-muted-foreground">Shown for reference. They don't change what the goal has saved.</p>
      <EntryTable
        label={`Transactions linked to ${goal.name}`}
        className="max-h-[55vh] overflow-y-auto rounded-lg border border-border"
        entries={linked}
        density="compact"
        footer={{
          label: 'Total',
          count: `${linked.length} ${linked.length === 1 ? 'entry' : 'entries'}`,
          net: `${contributed.total < 0 ? MINUS : ''}${formatCurrency(Math.abs(contributed.total), goal.currency)}`,
        }}
      />
      <UnratedCurrencyNotice currencies={contributed.excludedCurrencies} subject="linked transactions" />
    </div>
  )
}

// --- Main page ---

export default function BudgetsPage() {
  const { profile } = useAuth()
  const notify = useNotify()
  const { selectedMonth, startDay } = useCycle()
  const { budgets, loading, refreshing: budgetsRefreshing, error: budgetError, errorDetail: budgetErrorDetail, refetch: refetchBudgets, previousCycle, createBudget, createBudgets, updateBudget, deleteBudget } = useBudgets({ selectedMonth, startDay })
  const budgetsLoadState = resolveLoadState({ loading, error: budgetError, hasData: budgets.length > 0 })
  const budgetsRefreshLabel = `Loading ${new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}…`
  const { goals, loading: goalsLoading, error: goalsError, errorDetail: goalsErrorDetail, refetch: refetchGoals, createGoal, updateGoal, deleteGoal, addContribution } = useSavingsGoals()
  const goalsLoadState = resolveLoadState({ loading: goalsLoading, error: goalsError, hasData: goals.length > 0 })

  // The view lives in the URL so the header can hide the cycle stepper on Goals.
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('view') === 'goals' ? 'goals' : 'budgets'
  const setActiveTab = (view: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (view === 'goals') next.set('view', 'goals')
      else next.delete('view')
      return next
    }, { replace: true })
  }
  const [createOpen, setCreateOpen] = useState(false)
  const [editBudget, setEditBudget] = useState<Budget | null>(null)
  const [formError, setFormError] = useState<FormErrorValue>(null)
  const [createGoalOpen, setCreateGoalOpen] = useState(false)
  const [editGoal, setEditGoal] = useState<GoalWithContributions | null>(null)
  const [goalFormError, setGoalFormError] = useState<FormErrorValue>(null)
  const [contributionGoal, setContributionGoal] = useState<GoalWithContributions | null>(null)
  const [contributionError, setContributionError] = useState<FormErrorValue>(null)
  // One id per opened dialog: a retry after a lost response reuses it and is counted once (LED-312).
  const [contributionOpId, setContributionOpId] = useState('')
  const [selectedBudget, setSelectedBudget] = useState<Budget | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'budget' | 'goal'; id: string; name: string } | null>(null)
  const [linkedGoal, setLinkedGoal] = useState<GoalWithContributions | null>(null)

  const defaultCurrency = profile?.default_currency ?? 'USD'
  const { table: rateTable } = useExchangeRates()
  const selectedBudgetRange = React.useMemo(
    () => selectedBudget ? getBudgetCycleRange(selectedBudget.period, selectedMonth, startDay) : null,
    [selectedBudget, selectedMonth, startDay]
  )
  const {
    transactions: selectedBudgetCategoryTransactions,
    loading: selectedBudgetTransactionsLoading,
    error: selectedBudgetTransactionsError,
    errorDetail: selectedBudgetTransactionsErrorDetail,
    refetch: refetchSelectedBudgetTransactions,
  } = useTransactions(
    {
      categoryId: selectedBudget?.category_id,
      type: 'expense',
      startDate: selectedBudgetRange?.start,
      endDate: selectedBudgetRange?.end,
    },
    { enabled: selectedBudget != null },
  )
  // A budget on one subcategory lists only the category's rows tagged with it, as its spend counts.
  const selectedSubcategoryId = selectedBudget?.subcategory_id
  const selectedBudgetTransactions = React.useMemo(
    () => selectedSubcategoryId
      ? selectedBudgetCategoryTransactions.filter((tx) => tx.subcategory_id === selectedSubcategoryId)
      : selectedBudgetCategoryTransactions,
    [selectedBudgetCategoryTransactions, selectedSubcategoryId],
  )

  const handleCreateBudget = async (values: BudgetFormValues) => {
    const { error, errorDetail } = await createBudget({ ...values, is_active: true })
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    setCreateOpen(false)
  }

  const handleEditBudget = async (values: BudgetFormValues) => {
    if (!editBudget) return
    const { error, errorDetail } = await updateBudget(editBudget.id, values)
    if (error) { setFormError({ message: error, detail: errorDetail ?? null }); return }
    setFormError(null)
    setEditBudget(null)
  }

  const handleCreateGoal = async (values: GoalFormValues) => {
    const { error, errorDetail } = await createGoal(values)
    if (error) { setGoalFormError({ message: error, detail: errorDetail ?? null }); return }
    setGoalFormError(null)
    setCreateGoalOpen(false)
  }

  const handleEditGoal = async (values: GoalFormValues) => {
    if (!editGoal) return
    const { error, errorDetail } = await updateGoal(editGoal.id, values)
    if (error) { setGoalFormError({ message: error, detail: errorDetail ?? null }); return }
    setGoalFormError(null)
    setEditGoal(null)
  }

  const handleContribution = async (amount: number) => {
    if (!contributionGoal) return
    const { error, errorDetail } = await addContribution(contributionGoal.id, amount, contributionOpId)
    // A rejected or unsent contribution keeps the dialog and its amount, so Add Contribution retries (LED-313).
    if (error) { setContributionError({ message: error, detail: errorDetail ?? null }); return }
    setContributionError(null)
    setContributionGoal(null)
  }

  const openContribution = (goal: GoalWithContributions) => {
    setContributionOpId(crypto.randomUUID())
    setContributionError(null)
    setContributionGoal(goal)
  }
  const closeContribution = () => { setContributionGoal(null); setContributionError(null) }

  const monthlyBudgets = budgets.filter((b) => b.period === 'monthly')

  // The totals and the ordering both read the one budgets array, so they follow the stepper.
  const cycleRange = getBudgetCycleRange('monthly', selectedMonth, startDay)
  const today = getLocalDateString()
  const daysLeft = cycleDaysLeft(cycleRange.start, cycleRange.end, today)
  const markFor = (budget: Budget) => {
    const range = getBudgetCycleRange(budget.period, selectedMonth, startDay)
    return cycleMark(range.start, range.end, today)
  }
  const summary = summarizeBudgets(budgets, defaultCurrency)
  const sortedBudgets = sortByUsage(budgets)

  // "Add from last cycle": categories spent in last cycle that have no budget yet.
  const { categories: allCategories } = useCategories()
  const [addFromLastOpen, setAddFromLastOpen] = useState(false)
  const lastCycleSpend = previousCycle
    ? spendByCategory(previousCycle.txs, previousCycle.start, previousCycle.end, defaultCurrency, rateTable)
    : null
  const categoryById = new Map(allCategories.map((category) => [category.id, category]))
  const suggestions = lastCycleSpend
    ? lastCycleCandidates(lastCycleSpend, budgets.map((budget) => budget.category_id)).flatMap((candidate) => {
        const category = categoryById.get(candidate.category_id)
        return category ? [{ ...candidate, name: category.name, icon: category.icon }] : []
      })
    : []
  const suggestionUnrated = [
    ...new Set(
      (lastCycleSpend ?? [])
        .filter((row) => suggestions.some((suggestion) => suggestion.category_id === row.category_id))
        .flatMap((row) => row.unrated),
    ),
  ].sort()
  const addFromLastReason = !previousCycle
    ? "Last cycle's spending is not loaded yet, or you are offline."
    : suggestions.length === 0
      ? 'Every category you spent in last cycle already has a budget.'
      : null
  const handleAddFromLast = () =>
    createBudgets(
      suggestions.map((suggestion) => ({
        name: suggestion.name,
        category_id: suggestion.category_id,
        subcategory_id: null,
        amount: suggestion.amount,
        currency: defaultCurrency,
        period: 'monthly' as const,
        start_date: previousCycle?.start ?? getLocalDateString(),
        end_date: null,
        is_active: true,
        rollover_enabled: false,
      })),
    )

  // Search's "Edit the <category> budget" lands here as ?edit=<id>: open that
  // budget's editor once the list has loaded, then drop the param so a refresh
  // does not reopen it. A budget that no longer exists is said so, not ignored.
  const editParam = searchParams.get('edit')
  React.useEffect(() => {
    if (!editParam || budgetsLoadState === 'loading') return
    const target = budgets.find((budget) => budget.id === editParam)
    if (target) queueMicrotask(() => setEditBudget(target))
    else if (budgetsLoadState !== 'error') notify({ severity: 'failure', title: "Couldn't find that budget", body: 'It may have been deleted.' })
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('edit')
      return next
    }, { replace: true })
  }, [editParam, budgets, budgetsLoadState, notify, setSearchParams])

  return (
    <div className="page-shell py-4 md:pt-0 md:pb-8">
      {activeTab === 'budgets' ? (
        <>
          <PageActions desktopOnly>
            <Button
              variant="outline"
              disabled={addFromLastReason !== null}
              aria-describedby={addFromLastReason ? 'add-from-last-reason' : undefined}
              title={addFromLastReason ?? 'Add from last cycle'}
              onClick={() => setAddFromLastOpen(true)}
            >
              <CopyPlus /><span className="max-lg:sr-only">Add from last cycle</span>
            </Button>
            {addFromLastReason && <span id="add-from-last-reason" className="sr-only">{addFromLastReason}</span>}
            <Button onClick={() => setCreateOpen(true)}><Plus />Add budget</Button>
          </PageActions>
          <PhoneActions>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="More budget actions" />}><Ellipsis /></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuItem disabled={addFromLastReason !== null} onClick={() => setAddFromLastOpen(true)}><CopyPlus />Add from last cycle</DropdownMenuItem>
                {addFromLastReason && <p className="px-2 pb-1.5 text-xs text-muted-foreground">{addFromLastReason}</p>}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="Add budget" onClick={() => setCreateOpen(true)}><Plus /></Button>
          </PhoneActions>
        </>
      ) : (
        <>
          <PageActions desktopOnly><Button onClick={() => setCreateGoalOpen(true)}><Plus />Add goal</Button></PageActions>
          <PhoneActions>
            <Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="Add goal" onClick={() => setCreateGoalOpen(true)}><Plus /></Button>
          </PhoneActions>
        </>
      )}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <PageSwitch>
          <TabsList className="max-md:w-full" aria-label="Budgets and goals">
            <TabsTrigger value="budgets">Budgets</TabsTrigger>
            <TabsTrigger value="goals">Goals</TabsTrigger>
          </TabsList>
        </PageSwitch>

        {/* Budgets view */}
        <TabsContent value="budgets" className="space-y-4 max-md:mt-4 md:space-y-5">
          {budgetsLoadState === 'stale-error' && (
            <InlineLoadError message="Couldn't refresh your budgets. Showing what was last loaded." onRetry={() => void refetchBudgets()} />
          )}
          {budgetsLoadState === 'error' ? (
            <ErrorState title="Couldn't load your budgets" description={budgetError} detail={budgetErrorDetail} onRetry={() => void refetchBudgets()} />
          ) : budgetsLoadState === 'loading' ? (
            <div className="space-y-4 md:space-y-5" aria-busy="true"><SkeletonCard rows={1} /><SkeletonCard rows={6} /></div>
          ) : budgets.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No budgets yet"
              description="A budget is a limit for one category, each cycle"
              action={<Button onClick={() => setCreateOpen(true)}><Plus />Add budget</Button>}
            />
          ) : (
            <RefreshingRegion refreshing={budgetsRefreshing} label={budgetsRefreshLabel}>
              <div className="space-y-4 md:space-y-5">
                {summary.counted > 0 && (
                  <BudgetSummaryCard summary={summary} currency={defaultCurrency} daysLeft={daysLeft} mark={cycleMark(cycleRange.start, cycleRange.end, today)} />
                )}
                <BudgetTable
                  budgets={sortedBudgets}
                  summary={summary}
                  currency={defaultCurrency}
                  periodLabel={(period) => BUDGET_PERIOD_LABELS[period]}
                  markFor={markFor}
                  onSelect={setSelectedBudget}
                  onEdit={setEditBudget}
                  onDelete={(budget) => setDeleteTarget({ kind: 'budget', id: budget.id, name: budget.name })}
                />
                {monthlyBudgets.length > 0 && <PastCyclesCard budgets={sortByUsage(monthlyBudgets)} />}
              </div>
            </RefreshingRegion>
          )}
        </TabsContent>

        {/* Goals view */}
        <TabsContent value="goals" className="space-y-4 max-md:mt-4 md:space-y-5">
          {goalsLoadState === 'stale-error' && (
            <InlineLoadError message="Couldn't refresh your savings goals. Showing what was last loaded." onRetry={() => void refetchGoals()} />
          )}
          {goalsLoadState === 'error' ? (
            <ErrorState title="Couldn't load your savings goals" description={goalsError} detail={goalsErrorDetail} onRetry={() => void refetchGoals()} />
          ) : goalsLoadState === 'loading' ? (
            <div aria-busy="true"><SkeletonCard rows={4} /></div>
          ) : goals.length === 0 ? (
            <EmptyState
              icon={PiggyBank}
              title="No goals yet"
              description="Set an amount and a date, and see what to put aside each month"
              action={<Button onClick={() => setCreateGoalOpen(true)}><Plus />Add goal</Button>}
            />
          ) : (
            <GoalList
              goals={goals}
              onContribute={openContribution}
              onEdit={setEditGoal}
              onLinked={setLinkedGoal}
              onToggleComplete={async (goal) => {
                const { error } = await updateGoal(goal.id, { is_completed: !goal.is_completed })
                if (error) notify({ severity: 'failure', title: "Couldn't update the goal", body: error })
              }}
              onDelete={(goal) => setDeleteTarget({ kind: 'goal', id: goal.id, name: goal.name })}
            />
          )}
        </TabsContent>
      </Tabs>

      <ConfirmDelete
        kind={deleteTarget?.kind ?? 'budget'}
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDelete={(id) => deleteTarget?.kind === 'goal' ? deleteGoal(id) : deleteBudget(id)}
      />
      <Dialog open={!!linkedGoal} onOpenChange={(open) => { if (!open) setLinkedGoal(null) }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Linked to {linkedGoal?.name}</DialogTitle></DialogHeader>
          {linkedGoal && <LinkedTransactions goal={linkedGoal} />}
        </DialogContent>
      </Dialog>

      {/* Budget dialogs */}
      <Dialog open={!!selectedBudget} onOpenChange={(open) => { if (!open) setSelectedBudget(null) }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedBudget?.name ?? 'Budget'}
            </DialogTitle>
          </DialogHeader>
          {selectedBudget && selectedBudgetRange && (
            <BudgetTransactionsDialog
              budget={selectedBudget}
              transactions={selectedBudgetTransactions}
              loading={selectedBudgetTransactionsLoading}
              error={selectedBudgetTransactionsError}
              errorDetail={selectedBudgetTransactionsErrorDetail}
              onRetry={() => void refetchSelectedBudgetTransactions()}
              periodRange={selectedBudgetRange}
              onEdit={() => { setSelectedBudget(null); setEditBudget(selectedBudget) }}
              onDelete={() => { setSelectedBudget(null); setDeleteTarget({ kind: 'budget', id: selectedBudget.id, name: selectedBudget.name }) }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add budget</DialogTitle></DialogHeader>
          <FormError error={formError} />
          <BudgetForm
            onSubmit={handleCreateBudget}
            onClose={() => { setCreateOpen(false); setFormError(null) }}
            defaultValues={{ currency: defaultCurrency }}
          />
        </DialogContent>
      </Dialog>

      <AddFromLastCycleDialog
        open={addFromLastOpen}
        onOpenChange={setAddFromLastOpen}
        rows={suggestions}
        currency={defaultCurrency}
        cycleLabel={previousCycle ? `${formatCycleDay(previousCycle.start)} – ${formatCycleDay(previousCycle.end)}` : 'last cycle'}
        unrated={suggestionUnrated}
        onConfirm={handleAddFromLast}
      />
      <Dialog open={!!editBudget} onOpenChange={(o) => { if (!o) { setEditBudget(null); setFormError(null) } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit budget</DialogTitle></DialogHeader>
          <FormError error={formError} />
          {editBudget && (
            <BudgetForm
              defaultValues={editBudget}
              current={editBudget}
              onSubmit={handleEditBudget}
              onClose={() => { setEditBudget(null); setFormError(null) }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Goal dialogs */}
      <Dialog open={createGoalOpen} onOpenChange={setCreateGoalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add savings goal</DialogTitle></DialogHeader>
          <FormError error={goalFormError} />
          <GoalForm
            onSubmit={handleCreateGoal}
            onClose={() => { setCreateGoalOpen(false); setGoalFormError(null) }}
            defaultValues={{ currency: defaultCurrency }}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={!!editGoal} onOpenChange={(o) => { if (!o) { setEditGoal(null); setGoalFormError(null) } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit goal</DialogTitle></DialogHeader>
          <FormError error={goalFormError} />
          {editGoal && (
            <GoalForm
              defaultValues={editGoal}
              createdAt={editGoal.created_at}
              onSubmit={handleEditGoal}
              onClose={() => { setEditGoal(null); setGoalFormError(null) }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Contribution dialog */}
      <Dialog open={!!contributionGoal} onOpenChange={(o) => { if (!o) closeContribution() }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add money</DialogTitle></DialogHeader>
          <FormError error={contributionError} />
          {contributionGoal && (
            <ContributionDialog
              goal={contributionGoal}
              onClose={closeContribution}
              onSubmit={handleContribution}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
