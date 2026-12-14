import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Plus, Pencil, Trash2, Target, CopyPlus, History, PiggyBank,
  RefreshCw, CheckCircle2, CalendarDays, ChevronDown, ChevronRight as ChevronR, Smile,
} from 'lucide-react'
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
import { cycleDaysLeft, needsAttention, sortByUsage, summarizeBudgets } from '@/lib/budgetSummary'
import { lastCycleCandidates, spendByCategory } from '@/lib/budgetSuggestions'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { BudgetSummaryTiles } from '@/components/budgets/BudgetSummaryTiles'
import { NeedsAttention } from '@/components/budgets/NeedsAttention'
import { BudgetTable } from '@/components/budgets/BudgetTable'
import { DeleteBudgetButton } from '@/components/budgets/DeleteBudgetButton'
import { AddFromLastCycleDialog } from '@/components/budgets/AddFromLastCycleDialog'
import { deficitSettingLabel, spendWindowLabel } from '@/lib/overspending'
import { useDeficitBehaviour } from '@/hooks/useDeficitBehaviour'
import { BUDGET_TONE_BAR_CLASS, budgetTone, budgetUsage } from '@/lib/budgetUsage'
import { goalPace, goalStatus, type GoalStatus } from '@/lib/goalPace'
import { useCycle } from '@/contexts/cycleState'
import { useNotify } from '@/contexts/notificationState'
import { useTransactions } from '@/hooks/useTransactions'
import { useSavingsGoals, type GoalWithContributions } from '@/hooks/useSavingsGoals'
import { useCategories } from '@/hooks/useCategories'
import { useSubcategories } from '@/hooks/useSubcategories'
import { CURRENCIES, ACCOUNT_COLORS } from '@/types'
import { formatCurrency, formatDate, getLocalDateString } from '@/lib/utils'
import { INCOME, EXPENSE } from '@/constants/colors'
import { DEFAULT_CURRENCY } from '@/constants/accounts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { EmptyState } from '@/components/ui/empty-state'
import { InteractiveRow } from '@/components/ui/interactive-row'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { FormError } from '@/components/ui/form-error'
import type { FormErrorValue } from '@/lib/dataErrors'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState, InlineLoadError } from '@/components/ui/error-state'
import { RefreshingRegion } from '@/components/ui/refreshing-region'
import { resolveLoadState } from '@/lib/loadState'
import { Textarea } from '@/components/ui/textarea'
import { ColorPicker } from '@/components/ui/color-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { Budget, SavingsGoal } from '@/types'
import { useCategoryInk } from '@/hooks/useCategoryInk'
import { CategoryIcon } from '@/components/ui/category-icon'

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
      ? "Underspend is added to next period's limit — and overspend is subtracted from it. The balance accumulates across periods."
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
                        return cat ? `${cat.icon} ${cat.name}` : 'Select category'
                      }}
                    </SelectValue>
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categories.filter((c) => c.type === 'expense' || c.type === 'both').map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.icon} {c.name}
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
                {period === 'monthly' && startDay !== 1 && ', following your pay cycle — not the calendar month'}
                .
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
                <FormLabel>End Date (optional)</FormLabel>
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
                <FormLabel className="flex items-center gap-1.5 cursor-pointer">
                  <RefreshCw className="w-3.5 h-3.5" />
                  Rollover unused budget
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
                <p className={`font-medium tabular-nums ${allowance.carriedIn < 0 ? 'text-destructive' : allowance.carriedIn > 0 ? 'text-income' : ''}`}>
                  {allowance.carriedIn > 0 ? '+' : allowance.carriedIn < 0 ? '−' : ''}{formatCurrency(Math.abs(allowance.carriedIn), watchedCurrency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Effective this period</p>
                <p className="font-semibold tabular-nums">{formatCurrency(allowance.effective, watchedCurrency)}</p>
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
              <Link to="/settings" className="font-semibold text-primary hover:underline">Change this setting</Link>
            </p>
          </div>
        )}
        <div className="flex gap-2 justify-end pt-2">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving...' : 'Save budget'}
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
                        searchPlaceholder="Search emoji..."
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
                {formatCurrency(saved, watchedCurrency)} of {formatCurrency(target, watchedCurrency)} · {Math.round(pace.pct)}%
              </span>
            </div>
            {status && (
              <div className="flex items-center gap-2">
                <GoalStatusBadge status={status} currency={watchedCurrency} />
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
                  <p className="text-xs text-income">Target reached.</p>
                )}
              </div>
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Goals aren't linked to an account — <span className="font-medium text-foreground">Saved so far</span> is a number you maintain. Transfers to a savings account won't update it automatically.
        </p>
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
                  palette={ACCOUNT_COLORS}
                />
              </FormControl>
            </FormItem>
          )}
        />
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
            {form.formState.isSubmitting ? 'Saving...' : 'Save goal'}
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
          Adding to <span className="font-medium text-foreground">{goal.icon} {goal.name}</span>
          <br />Current: {formatCurrency(goal.current_amount, goal.currency)} / {formatCurrency(goal.target_amount, goal.currency)}
        </p>
        <FormField
          control={form.control}
          name="amount"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Contribution Amount ({goal.currency})</FormLabel>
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
            {form.formState.isSubmitting ? 'Adding...' : 'Add contribution'}
          </Button>
        </div>
      </form>
    </Form>
  )
}

// --- Budget history card ---

function BudgetHistoryCard({ budget }: { budget: Budget }) {
  const history = budget.history ?? []
  const showRollover = budget.rollover_enabled && canRollover(budget.period)
  if (history.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No history yet"
        description="Data appears after the first complete month."
        bare
      />
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-muted-foreground text-xs">
            <th className="text-left py-2 pr-3 font-medium">Month</th>
            {showRollover && (
              <th className="text-right py-2 px-3 font-medium">Rollover</th>
            )}
            <th className="text-right py-2 px-3 font-medium">Budget</th>
            {showRollover && (
              <th className="text-right py-2 px-3 font-medium">Effective</th>
            )}
            <th className="text-right py-2 px-3 font-medium">Spent</th>
            <th className="text-right py-2 pl-3 font-medium">Result</th>
          </tr>
        </thead>
        <tbody>
          {history.map((entry) => {
            const effective = entry.budget_amount + entry.rollover_in
            const { over, barPct: pct } = budgetUsage(entry.spent_amount, effective)
            const month = new Date(entry.period_start + 'T00:00:00').toLocaleDateString(undefined, {
              month: 'short',
              year: 'numeric',
            })

            return (
              <tr key={entry.period_start} className="border-b last:border-0">
                <td className="py-2 pr-3 font-medium">{month}</td>
                {showRollover && (
                  <td className={`text-right py-2 px-3 text-xs ${entry.rollover_in >= 0 ? 'text-income dark:text-income' : 'text-destructive'}`}>
                    {entry.rollover_in >= 0 ? '+' : ''}{formatCurrency(entry.rollover_in, entry.currency)}
                  </td>
                )}
                <td className="text-right py-2 px-3 text-muted-foreground">
                  {formatCurrency(entry.budget_amount, entry.currency)}
                </td>
                {showRollover && (
                  <td className="text-right py-2 px-3 font-medium">
                    {formatCurrency(effective, entry.currency)}
                  </td>
                )}
                <td className="text-right py-2 px-3">
                  {formatCurrency(entry.spent_amount, entry.currency)}
                </td>
                <td className="text-right py-2 pl-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <div className="w-14 hidden sm:block">
                      <Progress
                        value={pct}
                        className={`h-1.5 ${BUDGET_TONE_BAR_CLASS[budgetTone(pct, over)]}`}
                      />
                    </div>
                    {over
                      ? <span className="text-xs text-destructive font-medium whitespace-nowrap">
                          +{formatCurrency(entry.spent_amount - effective, entry.currency)}
                        </span>
                      : <span className="text-xs text-income dark:text-income whitespace-nowrap">
                          -{formatCurrency(effective - entry.spent_amount, entry.currency)}
                        </span>
                    }
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function BudgetTransactionsDialog({
  budget,
  transactions,
  loading,
  error,
  errorDetail,
  onRetry,
  periodRange,
}: {
  budget: Budget
  transactions: ReturnType<typeof useTransactions>['transactions']
  loading: boolean
  error: string | null
  errorDetail: string | null
  onRetry: () => void
  periodRange: { start: string; end: string }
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
      <div className="rounded-lg border bg-muted/30 p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <CategoryIcon icon={budget.category?.icon} /> {budget.category?.name ?? 'Budget category'}
              {budget.subcategory && <span className="text-muted-foreground"> · {budget.subcategory.name}</span>}
            </p>
            <p className="text-xs text-muted-foreground">
              {formatDate(periodRange.start)} - {formatDate(periodRange.end)}
            </p>
          </div>
          <Badge variant={remaining < 0 ? 'destructive' : 'secondary'} className="shrink-0">
            {transactions.length} transaction{transactions.length === 1 ? '' : 's'}
          </Badge>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Spent</p>
            <p className="font-semibold">{formatCurrency(total, budget.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Budget</p>
            <p className="font-semibold">{formatCurrency(effective, budget.currency)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{remaining < 0 ? 'Over' : 'Left'}</p>
            <p className={remaining < 0 ? 'font-semibold text-destructive' : 'font-semibold text-income dark:text-income'}>
              {formatCurrency(Math.abs(remaining), budget.currency)}
            </p>
          </div>
        </div>
        <div className="mt-2">
          <UnratedCurrencyNotice currencies={unrated} />
        </div>
      </div>

      {loadState === 'loading' ? (
        <div className="space-y-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-14" />)}
        </div>
      ) : transactions.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-8 text-center">
          <p className="text-sm font-medium">No matching transactions</p>
          <p className="text-xs text-muted-foreground">
            {budget.subcategory_id
              ? 'Expenses in this subcategory and period will appear here.'
              : 'Expenses in this category and period will appear here.'}
          </p>
        </div>
      ) : (
        <ScrollArea className="max-h-[50vh] pr-3">
          <div className="space-y-2">
            {transactions.map((tx) => {
              const converted = amountInCurrency(tx, budget.currency, rateTable)

              return (
                <div key={tx.id} className="rounded-lg border bg-card p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{tx.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(tx.date)}
                        {tx.account?.name ? ` · ${tx.account.name}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {converted === null ? (
                        <p className="text-sm font-semibold text-muted-foreground">No {tx.currency} rate</p>
                      ) : (
                        <p className="text-sm font-semibold text-destructive">
                          -{formatCurrency(converted, budget.currency)}
                        </p>
                      )}
                      {tx.currency !== budget.currency && (
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(tx.amount, tx.currency)}
                        </p>
                      )}
                    </div>
                  </div>
                  {(tx.subcategory || (tx.tags?.length ?? 0) > 0) && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {tx.subcategory && (
                        <Badge variant="outline" className="text-xs py-0 px-1.5">{tx.subcategory.name}</Badge>
                      )}
                      {tx.tags?.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-2xs py-0 px-1.5 h-4 text-muted-foreground">
                          # {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  )
}

// --- Savings goal card ---

/** "On track" / "Behind by $X" (LED-235); nothing when the goal has no date or is complete. */
function GoalStatusBadge({ status, currency }: { status: GoalStatus | null; currency: string }) {
  if (!status) return null
  return status.kind === 'on-track' ? (
    <Badge variant="outline" className="text-xs border-income/40 text-income">On track</Badge>
  ) : (
    <Badge variant="outline" className="text-xs border-warning/40 text-warning">
      Behind by {formatCurrency(status.by, currency)}
    </Badge>
  )
}

function SavingsGoalCard({
  goal,
  onEdit,
  onDelete,
  onContribute,
  onToggleComplete,
}: {
  goal: GoalWithContributions
  onEdit: () => void
  onDelete: () => void
  onContribute: () => void
  onToggleComplete: () => void
}) {
  const ink = useCategoryInk()
  const [expanded, setExpanded] = useState(false)
  const { table: rateTable } = useExchangeRates()
  const contributed = goalContributionTotal(goal.linkedTransactions ?? [], goal.currency, rateTable)
  const pace = goalPace({ target: goal.target_amount, saved: goal.current_amount, deadline: goal.deadline })
  const { pct, remaining } = pace
  const status = goalStatus({
    target: goal.target_amount,
    saved: goal.current_amount,
    createdAt: goal.created_at,
    deadline: goal.deadline,
    isCompleted: goal.is_completed,
  })

  const deadlineInfo = (() => {
    if (goal.is_completed) return null
    if (pace.status === 'overdue') return { label: 'Past target date', urgent: true }
    if (pace.status !== 'on-pace' || pace.monthsLeft === null) return null
    return { label: `${pace.monthsLeft}mo left`, urgent: pace.monthsLeft <= 1 }
  })()

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0"
              style={{ backgroundColor: ink(goal.color) + '22', color: ink(goal.color) }}
            >
              {goal.icon}
            </div>
            <div>
              <CardTitle className="text-base flex items-center gap-1.5">
                {goal.name}
                {goal.is_completed && <CheckCircle2 className="w-4 h-4 text-income" />}
              </CardTitle>
              <div className="flex gap-1.5 mt-0.5 flex-wrap">
                {goal.deadline && (
                  <Badge variant="outline" className="text-xs gap-1">
                    <CalendarDays className="w-3 h-3" />
                    {formatTargetMonth(goal.deadline)}
                  </Badge>
                )}
                {deadlineInfo && (
                  <Badge variant={deadlineInfo.urgent ? 'destructive' : 'secondary'} className="text-xs">
                    {deadlineInfo.label}
                  </Badge>
                )}
                <GoalStatusBadge status={status} currency={goal.currency} />
              </div>
            </div>
          </div>
          <div className="flex gap-1">
            {!goal.is_completed && (
              <Button variant="ghost" size="icon" className="h-7 w-7" title="Add contribution" onClick={onContribute}>
                <Plus className="w-3 h-3" />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onEdit}>
              <Pencil className="w-3 h-3" />
            </Button>
            <AlertDialog>
              <AlertDialogTrigger render={<Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" />}>
                <Trash2 className="w-3 h-3" />
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete goal?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will permanently delete "{goal.name}".
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={onDelete}>Delete</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] ease-(--ease-out) duration-(--dur-meter)"
            style={{
              width: `${pct}%`,
              backgroundColor: goal.is_completed ? 'var(--income)' : ink(goal.color),
            }}
          />
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            {formatCurrency(goal.current_amount, goal.currency)} saved
          </span>
          <span className="font-medium">
            {pct >= 100
              ? <span style={{ color: INCOME }}>Goal reached</span>
              : <span>{formatCurrency(remaining, goal.currency)} to go</span>
            }
          </span>
        </div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {Math.round(pct)}% of {formatCurrency(goal.target_amount, goal.currency)}
            {!goal.is_completed && pace.status === 'on-pace' && goal.deadline && (
              <> · <span className="font-medium text-foreground">{formatCurrency(pace.perMonth ?? 0, goal.currency)}/mo</span> to hit {formatTargetMonth(goal.deadline)}</>
            )}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 text-xs px-2 text-muted-foreground hover:text-foreground"
            onClick={onToggleComplete}
          >
            {goal.is_completed ? 'Mark active' : 'Mark complete'}
          </Button>
        </div>
        {goal.notes && (
          <p className="text-xs text-muted-foreground border-t pt-2">{goal.notes}</p>
        )}
        {(goal.linkedTransactions?.length ?? 0) > 0 && (
          <div className="border-t pt-2">
            <button
              type="button"
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronR className="w-3 h-3" />}
              {goal.linkedTransactions!.length} linked transaction{goal.linkedTransactions!.length !== 1 ? 's' : ''}
              <span className="ml-1 font-medium" style={{ color: contributed.total >= 0 ? INCOME : EXPENSE }}>
                ({contributed.total >= 0 ? '+' : ''}{formatCurrency(contributed.total, goal.currency)})
              </span>
            </button>
            <UnratedCurrencyNotice currencies={contributed.excludedCurrencies} subject="linked transactions" />
            {expanded && (
              <div className="mt-2 space-y-1">
                <p className="text-xs text-muted-foreground">Shown for reference — they don't change Saved so far.</p>
                {goal.linkedTransactions!.slice(0, 10).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between text-xs py-1 px-2 rounded bg-muted/40">
                    <span className="text-muted-foreground">{tx.date}</span>
                    <span className="truncate flex-1 mx-2">{tx.description}</span>
                    <span style={{ color: tx.type === 'income' ? INCOME : EXPENSE }}>
                      {tx.type === 'income' ? '+' : '−'}{formatCurrency(tx.amount, tx.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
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

  // Summary, ordering and the attention list all read the one budgets array, so they follow the stepper.
  const isTableSurface = useMediaQuery('(min-width: 768px)')
  const cycleRange = getBudgetCycleRange('monthly', selectedMonth, startDay)
  const daysLeft = cycleDaysLeft(cycleRange.start, cycleRange.end, getLocalDateString())
  const summary = summarizeBudgets(budgets, defaultCurrency)
  const sortedBudgets = sortByUsage(budgets)
  const attention = needsAttention(budgets)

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
    <div className="p-4 md:p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 max-md:basis-full">
          {/* The phone header is the page's one h1 (M-03). */}
          <p className="text-muted-foreground text-sm">Track spending limits and savings targets</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <TabsList className="grid w-full max-w-xs grid-cols-2" aria-label="Budgets and goals">
            <TabsTrigger value="budgets" className="gap-1.5">
              <Target className="w-3.5 h-3.5" />Budgets
            </TabsTrigger>
            <TabsTrigger value="goals" className="gap-1.5">
              <PiggyBank className="w-3.5 h-3.5" />Goals
            </TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            {activeTab === 'budgets' && (
              <>
                <Button
                  variant="outline"
                  className="gap-2"
                  size="sm"
                  disabled={addFromLastReason !== null}
                  aria-describedby={addFromLastReason ? 'add-from-last-reason' : undefined}
                  onClick={() => setAddFromLastOpen(true)}
                >
                  <CopyPlus className="w-4 h-4" />Add from last cycle
                </Button>
                {addFromLastReason && <span id="add-from-last-reason" className="sr-only">{addFromLastReason}</span>}
                <Button className="gap-2" size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="w-4 h-4" />Add budget
                </Button>
              </>
            )}
            {activeTab === 'goals' && (
              <Button className="gap-2" size="sm" onClick={() => setCreateGoalOpen(true)}>
                <Plus className="w-4 h-4" />Add goal
              </Button>
            )}
          </div>
        </div>

        {/* Budgets view */}
        <TabsContent value="budgets" className="mt-4 space-y-4">
          {budgetsLoadState === 'stale-error' && (
            <InlineLoadError message="Couldn't refresh your budgets. Showing what was last loaded." onRetry={() => void refetchBudgets()} />
          )}
          {budgetsLoadState === 'error' ? (
            <ErrorState title="Couldn't load your budgets" description={budgetError} detail={budgetErrorDetail} onRetry={() => void refetchBudgets()} />
          ) : budgetsLoadState === 'loading' ? (
            <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-36 bg-skeleton-page" />)}</div>
          ) : budgets.length === 0 ? (
            <Card className="text-center py-16">
              <CardContent>
                <Target className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="font-medium">No budgets yet</p>
                <p className="text-sm text-muted-foreground">Set spending limits per category</p>
              </CardContent>
            </Card>
          ) : (
            <RefreshingRegion refreshing={budgetsRefreshing} label={budgetsRefreshLabel}>
            <div className="space-y-4">
            <BudgetSummaryTiles summary={summary} currency={defaultCurrency} daysLeft={daysLeft} />
            <NeedsAttention items={attention} daysLeft={daysLeft} />
            {isTableSurface ? (
              <BudgetTable
                budgets={sortedBudgets}
                defaultCurrency={defaultCurrency}
                periodLabel={(period) => BUDGET_PERIOD_LABELS[period]}
                onSelect={setSelectedBudget}
                onEdit={setEditBudget}
                onDelete={(budget) => deleteBudget(budget.id)}
              />
            ) : (
            <div className="space-y-4">
            {sortedBudgets.map((budget, idx) => {
              const spent = budget.spent ?? 0
              const effective = budget.effective_amount ?? budget.amount
              const { usedPct, barPct: pct, over } = budgetUsage(spent, effective)
              const remaining = effective - spent
              const rollover = budget.rollover_amount ?? 0
              const rolloverActive = budget.rollover_enabled && canRollover(budget.period)
              const hasRollover = rolloverActive && rollover !== 0

              return (
                <InteractiveRow
                  as={Card}
                  key={budget.id}
                  className="animate-fade-up cursor-pointer transition-colors hover:border-primary/40 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
                  style={{ '--anim-delay': `${Math.min(idx * 60, 240)}ms` } as React.CSSProperties}
                  onActivate={() => setSelectedBudget(budget)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        {budget.category && <CategoryIcon icon={budget.category.icon} />}
                        <div>
                          <CardTitle className="text-base">{budget.name}</CardTitle>
                          <div className="flex gap-1 mt-0.5 flex-wrap">
                            {budget.period !== 'monthly' && <span className="text-xs text-muted-foreground">{BUDGET_PERIOD_LABELS[budget.period]}</span>}
                            {budget.category && (
                              <Badge variant="secondary" className="text-xs">
                                {budget.category.name}{budget.subcategory ? ` · ${budget.subcategory.name}` : ''}
                              </Badge>
                            )}
                            {rolloverActive && (
                              <Badge variant="outline" className="text-xs gap-0.5 text-transfer border-transfer/40">
                                <RefreshCw className="w-2.5 h-2.5" />Rollover
                              </Badge>
                            )}
                            {over && (
                              <Badge variant="destructive" className="text-xs">Over budget</Badge>
                            )}
                            {budgetTone(pct, over) === 'gold' && (
                              <Badge variant="outline" className="text-xs text-warning border-warning/40">Warning</Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={(event) => {
                            event.stopPropagation()
                            setEditBudget(budget)
                          }}
                        >
                          <Pencil className="w-3 h-3" />
                        </Button>
                        <DeleteBudgetButton name={budget.name} onDelete={() => deleteBudget(budget.id)} />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {hasRollover && (
                      <div className="flex flex-col gap-0.5 text-xs mb-1 p-2 rounded-md bg-muted/50">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Base budget</span>
                          <span>{formatCurrency(budget.amount, budget.currency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <RefreshCw className="w-2.5 h-2.5" />
                            {rollover >= 0 ? 'Rollover surplus' : 'Rollover debt'}
                          </span>
                          <span className={rollover >= 0 ? 'text-income dark:text-income' : 'text-destructive'}>
                            {rollover >= 0 ? '+' : ''}{formatCurrency(rollover, budget.currency)}
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center gap-3">
                      <Progress
                        value={pct}
                        className={`flex-1 ${BUDGET_TONE_BAR_CLASS[budgetTone(pct, over)]}`}
                      />
                      <span className={`shrink-0 text-sm font-medium tabular-nums ${over ? 'text-destructive' : 'text-muted-foreground'}`}>
                        {usedPct === null ? 'Over' : `${usedPct}%`}
                      </span>
                    </div>
                    {budget.currency !== defaultCurrency && (
                      <p className="text-xs text-primary">
                        Budget is in {budget.currency} — transactions in other currencies are converted using their exchange rate.
                      </p>
                    )}
                    <UnratedCurrencyNotice currencies={budget.unrated_currencies ?? []} />
                    <div className="flex justify-between text-sm">
                      <span className={over ? 'text-destructive font-medium' : 'text-muted-foreground'}>
                        {formatCurrency(spent, budget.currency)} spent
                        {spendWindowLabel(budget.period) && ` · ${spendWindowLabel(budget.period)}`}
                        {(budget.scheduled ?? 0) > 0 && ` · + ${formatCurrency(budget.scheduled ?? 0, budget.currency)} scheduled`}
                      </span>
                      <span className="font-medium">
                        {over
                          ? <span className="text-destructive">{formatCurrency(Math.abs(remaining), budget.currency)} over</span>
                          : <span style={{ color: INCOME }}>{formatCurrency(remaining, budget.currency)} left</span>
                        }
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground text-right">
                      {hasRollover
                        ? `Effective: ${formatCurrency(effective, budget.currency)}`
                        : `Budget: ${formatCurrency(budget.amount, budget.currency)}`}
                    </p>
                    <p className="flex items-center justify-end gap-1 text-xs text-primary">
                      <CalendarDays className="h-3 w-3" />
                      View covered transactions
                    </p>
                  </CardContent>
                </InteractiveRow>
              )
            })}
            </div>
            )}
            </div>
            </RefreshingRegion>
          )}

          {/* Budget history: shown once budgets are on screen; the list above owns the error and loading states */}
          {budgets.length > 0 && (
          <section className="space-y-4 pt-4" aria-labelledby="budget-history-heading">
          <h2 id="budget-history-heading" className="flex items-center gap-1.5 text-base font-semibold">
            <History className="w-4 h-4" />Budget history
          </h2>
          {monthlyBudgets.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Budget history is tracked for monthly budgets. Create one to get started.
            </p>
          ) : (
            <RefreshingRegion refreshing={budgetsRefreshing} label={budgetsRefreshLabel}>
            <div className="space-y-4">
            {monthlyBudgets.map((budget) => (
              <Card key={budget.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    {budget.category && <CategoryIcon icon={budget.category.icon} />}
                    <div>
                      <CardTitle className="text-base">{budget.name}</CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {budget.category?.name} · Last 6 months
                        {budget.rollover_enabled && canRollover(budget.period) && ' · Rollover enabled'}
                      </p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <BudgetHistoryCard budget={budget} />
                </CardContent>
              </Card>
            ))}
            </div>
            </RefreshingRegion>
          )}
          {budgets.some((b) => b.period !== 'monthly') && (
            <p className="text-xs text-center text-muted-foreground pt-1">
              History tracking is available for monthly budgets only.
            </p>
          )}
          </section>
          )}
        </TabsContent>

        {/* Goals view */}
        <TabsContent value="goals" className="mt-4 space-y-4">
          {goalsLoadState === 'stale-error' && (
            <InlineLoadError message="Couldn't refresh your savings goals. Showing what was last loaded." onRetry={() => void refetchGoals()} />
          )}
          {goalsLoadState === 'error' ? (
            <ErrorState title="Couldn't load your savings goals" description={goalsError} detail={goalsErrorDetail} onRetry={() => void refetchGoals()} />
          ) : goalsLoading ? (
            <div className="space-y-4">{[...Array(2)].map((_, i) => <Skeleton key={i} className="h-40 bg-skeleton-page" />)}</div>
          ) : goals.length === 0 ? (
            <Card className="text-center py-16">
              <CardContent>
                <PiggyBank className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="font-medium">No savings goals yet</p>
                <p className="text-sm text-muted-foreground">
                  Set a target amount and deadline to track your progress
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {goals.filter((g) => !g.is_completed).map((goal) => (
                <SavingsGoalCard
                  key={goal.id}
                  goal={goal}
                  onEdit={() => setEditGoal(goal)}
                  onDelete={async () => { await deleteGoal(goal.id) }}
                  onContribute={() => openContribution(goal)}
                  onToggleComplete={() => updateGoal(goal.id, { is_completed: true })}
                />
              ))}
              {goals.filter((g) => g.is_completed).length > 0 && (
                <>
                  <p className="text-xs text-muted-foreground font-medium pt-2">Completed</p>
                  {goals.filter((g) => g.is_completed).map((goal) => (
                    <SavingsGoalCard
                      key={goal.id}
                      goal={goal}
                      onEdit={() => setEditGoal(goal)}
                      onDelete={async () => { await deleteGoal(goal.id) }}
                      onContribute={() => openContribution(goal)}
                      onToggleComplete={() => updateGoal(goal.id, { is_completed: false })}
                    />
                  ))}
                </>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>

      {/* Budget dialogs */}
      <Dialog open={!!selectedBudget} onOpenChange={(open) => { if (!open) setSelectedBudget(null) }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedBudget?.name ?? 'Budget'} transactions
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
          <DialogHeader><DialogTitle>Add contribution</DialogTitle></DialogHeader>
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
