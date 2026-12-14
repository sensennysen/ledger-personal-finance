import { WidgetDragContext } from '@/contexts/widgetDragState'
import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Plus,
  X,
} from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import type { ComparisonTone } from '@/lib/dashboardComparison'
import { useAuth } from '@/contexts/AuthContext'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { converterTo } from '@/lib/exchangeRates'
import { useAccounts } from '@/hooks/useAccounts'
import { useTransactions } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { useLoanPurchases } from '@/hooks/useLoanPurchases'
import { useBudgets } from '@/hooks/useBudgets'
import { useDashboardData, type DashboardChartPeriod } from '@/hooks/useDashboardData'
import { DEFAULT_WIDGET_ORDER, useDashboardPrefs, type DashboardWidgetKey } from '@/hooks/useDashboardPrefs'
import { useSpendingAlerts } from '@/hooks/useSpendingAlerts'
import { usePreferences } from '@/hooks/usePreferences'
import { useFlipReorder } from '@/hooks/useFlipReorder'
import { formatCurrency, getCurrencySymbol, getLocalDateString, cn } from '@/lib/utils'
import { useCycle } from '@/contexts/cycleState'
import { INCOME, EXPENSE } from '@/constants/colors'
import { Skeleton, SkeletonText } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { InlineLoadError } from '@/components/ui/error-state'
import { RefreshingRegion } from '@/components/ui/refreshing-region'
import { DashboardWidgetBoundary } from '@/components/dashboard/DashboardWidgetBoundary'
import type { Budget } from '@/types'
import { DashboardDetailDialogs, type DashboardDetailView } from '@/components/dashboard/DashboardDetailDialogs'
import { DashboardWidgetSettingsSheet } from '@/components/dashboard/DashboardWidgetSettingsSheet'
import { DashboardCreditCardMonitor } from '@/components/dashboard/DashboardCreditCardMonitor'
import { DashboardCashFlowChart } from '@/components/dashboard/DashboardCashFlowChart'
import { DashboardCategoryPieCard } from '@/components/dashboard/DashboardCategoryPieCard'
import { DashboardRecentTransactionsCard } from '@/components/dashboard/DashboardRecentTransactionsCard'
import { DashboardBudgetProgressCard } from '@/components/dashboard/DashboardBudgetProgressCard'
import { DashboardUpcomingBillsCard } from '@/components/dashboard/DashboardUpcomingBillsCard'
import { DashboardAttentionCard } from '@/components/dashboard/DashboardAttentionCard'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { DashboardCashFlowForecastCard } from '@/components/dashboard/DashboardCashFlowForecastCard'
import { DashboardFirstRunChecklist } from '@/components/dashboard/DashboardFirstRunChecklist'
import { getCreditCardSpending } from '@/lib/creditCards'
import { afterScheduledLabel } from '@/lib/scheduledBalances'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import type { AppLayoutContext } from '@/components/layout/AppLayout'
import { TransactionKindMenu } from '@/components/transactions/TransactionKindMenu'

/** "This month · + ₱1,200.00 scheduled" when rows later in the cycle are not counted yet (LED-238). */
function withScheduled(sub: string, upcoming: number, currency: string): string {
  return upcoming > 0 ? `${sub} · + ${formatCurrency(upcoming, currency)} scheduled` : sub
}

/** "Assets minus Liabilities · after − ₱100.00 scheduled" when rows dated later are already in the stored balances (LED-251). */
function withAfterScheduled(sub: string, scheduled: number, currency: string): string {
  const label = afterScheduledLabel(scheduled, currency, formatCurrency)
  return label ? `${sub} · ${label}` : sub
}

// A figure whose source failed to load: unknown, not zero (LED-350).
const UNREAD = '—'

function StatCard({
  title,
  value,
  sub,
  subTone = 'neutral',
  loading,
  variant = 'default',
  onClick,
  className,
  note,
}: {
  title: string
  value: string
  sub?: string
  /** Whether `sub` is good or bad news, from the comparison it carries (LED-340). */
  subTone?: ComparisonTone
  loading?: boolean
  variant?: 'balance' | 'income' | 'expense' | 'default'
  onClick?: () => void
  className?: string
  note?: React.ReactNode
}) {
  const accentColor =
    variant === 'income' ? INCOME
    : variant === 'expense' ? EXPENSE
    : 'var(--primary)'

  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `View ${title.toLowerCase()} details` : undefined}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-border p-5 2xl:px-4 2xl:py-3 transition-colors duration-(--dur-base) group bg-card press-scale focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring',
        onClick && 'cursor-pointer select-none',
        className
      )}
      onClick={onClick}
      onKeyDown={(event) => {
        if (onClick && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          onClick()
        }
      }}

    >


      <div className="flex items-start justify-between mb-4 2xl:mb-2">
        <p className="text-xs font-medium text-muted-foreground">{title}</p>
        <div className="flex items-center gap-1.5">
          {onClick && (
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 group-hover:text-muted-foreground transition-colors" />
          )}
        </div>
      </div>

      {loading ? (
        <>
          <div className="mb-2 flex h-[1.75rem] items-center"><Skeleton className="h-6 w-32" /></div>
          {sub !== undefined && <div className="text-2xs"><SkeletonText className="w-24" /></div>}
          {/* The loaded tile always has this wrapper, empty or not, so the 8px is not data-dependent (LED-200). */}
          {note && <div className="mt-2" />}
        </>
      ) : (
        <>
          <p
            className={cn(
              'text-figure font-medium leading-none mb-2',
              'money money-display',
              value === UNREAD && 'text-muted-foreground'
            )}
            style={variant !== 'balance' && value !== UNREAD ? { color: accentColor } : undefined}
          >
            {value}
          </p>
          {sub && (
            <p
              className="text-2xs font-medium"
              style={{
                color: subTone === 'good' ? INCOME : subTone === 'bad' ? EXPENSE : 'var(--muted-foreground)',
              }}
            >
              {sub}
            </p>
          )}
          {note && <div className="mt-2">{note}</div>}
        </>
      )}
    </div>
  )
}

function formatMonthLabel(key: string) {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

const NO_BUDGETS: Budget[] = []

export default function DashboardPage() {
  const { openAddTransactionModal, openQuickLog, openReceiptCapture } = useOutletContext<AppLayoutContext>()
  const { profile } = useAuth()
  const currency = profile?.default_currency ?? 'USD'
  const currencySymbol = getCurrencySymbol(currency)
  const { table: rateTable } = useExchangeRates()
  const convertToDefault = useMemo(() => converterTo(rateTable, currency), [rateTable, currency])
  const { accounts, loading: accountsLoading, error: accountsError, refetch: refetchAccounts, updateAccount } = useAccounts()
  const { transactions, loading: txLoading, error: txError, refetch: refetchTransactions } = useTransactions()
  const { categories } = useCategories()
  const { purchases: loanPurchases, allocations: loanAllocations, loading: loansLoading, error: loansError, refetch: refetchLoans } = useLoanPurchases()
  const { startDay, selectedMonth } = useCycle()
  const { budgets, refreshing: budgetsRefreshing } = useBudgets({ selectedMonth, startDay })
  const [chartPeriod, setChartPeriod] = useState<DashboardChartPeriod>('month')
  const [detailView, setDetailView] = useState<DashboardDetailView>(null)

  const {
    isCurrentMonth,
    stats,
    comparisons,
    cashFlowData,
    excludedCashFlowCurrencies,
    monthIncomeTx,
    monthExpenseTx,
    expensesByCategory,
    expensesByCategoryExcluded,
    expenseCategoryDetails,
    recentTx,
    upcomingBills,
    cashFlowForecast,
    creditCards,
    creditCardsWithState,
  } = useDashboardData({
    accounts,
    categories,
    transactions,
    loanPurchases,
    loanAllocations,
    chartPeriod,
    selectedMonth,
    startDay,
    baseCurrency: currency,
    convert: convertToDefault,
    rateTable,
  })

  const monthLabel = formatMonthLabel(selectedMonth)
  const loading = accountsLoading || txLoading || loansLoading
  // Figures below are sums over these sources; a failed source would read as zero, so say so once.
  const loadFailed = !!(accountsError || txError || loansError)
  // A failed read with nothing to show is unknown, not zero: those figures and cards say so instead.
  const accountsUnread = !!accountsError && accounts.length === 0
  const txUnread = !!txError && transactions.length === 0
  // A failed read would make the comparison false, so the cards fall back to naming the period (LED-340).
  const periodLabel = isCurrentMonth ? 'This month' : monthLabel
  const netWorthChange = comparisons.netWorthChange
  const netWorthSub = loadFailed
    ? 'Assets minus liabilities'
    : `${Math.abs(netWorthChange) < 0.005 ? 'No change' : `${netWorthChange > 0 ? '+' : '−'}${formatCurrency(Math.abs(netWorthChange), currency)}`} ${isCurrentMonth ? 'this cycle' : `in ${monthLabel}`}`
  const netWorthTone: ComparisonTone = loadFailed || Math.abs(netWorthChange) < 0.005 ? 'neutral' : netWorthChange > 0 ? 'good' : 'bad'
  const retryFailedSources = () => {
    if (accountsError) void refetchAccounts()
    if (txError) void refetchTransactions()
    if (loansError) void refetchLoans()
  }
  const { widgets, widgetOrder, toggle, moveWidget, reorderWidget } = useDashboardPrefs()
  const { prefs } = usePreferences()
  // While a new cycle loads the budgets on screen belong to the previous one; don't alert on them.
  const alerts = useSpendingAlerts(budgetsRefreshing ? NO_BUDGETS : budgets, transactions, prefs.largeTransactionThreshold)
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set())
  const [draggedWidget, setDraggedWidget] = useState<DashboardWidgetKey | null>(null)
  const [dropTargetWidget, setDropTargetWidget] = useState<DashboardWidgetKey | null>(null)
  const [isDesktopDrag, setIsDesktopDrag] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  )

  const visibleAlerts = alerts.filter((alert) => !dismissedAlerts.has(alert.id))
  const dismissAlert = (id: string) => setDismissedAlerts((state) => new Set([...state, id]))
  const payBill = (payment: { accountId: string; amount: number; date: string }) =>
    openAddTransactionModal('loan-repayment', {
      targetAccountId: payment.accountId,
      prefill: { amount: payment.amount, date: payment.date },
    })
  // Phones fold warnings and bills into one card under net worth (M-08).
  const phone = useMediaQuery('(max-width: 767px)')
  const orderedWidgetControls = widgetOrder.filter((key) => DEFAULT_WIDGET_ORDER.includes(key))
  const setWidgetControlRef = useFlipReorder(orderedWidgetControls)

  const widgetGridStyle = (key: DashboardWidgetKey) => {
    const index = widgetOrder.indexOf(key)
    return { order: 10 + (index === -1 ? DEFAULT_WIDGET_ORDER.length : index) }
  }

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)')
    const handleChange = () => {
      setIsDesktopDrag(mediaQuery.matches)
      if (!mediaQuery.matches) {
        setDraggedWidget(null)
        setDropTargetWidget(null)
      }
    }

    handleChange()
    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    if (!navigator.onLine || creditCards.length === 0) return

    const today = new Date()
    const day = today.getDate()

    const lockStatementBalances = async () => {
      for (const creditCard of creditCards) {
        if (!creditCard.statement_day || day < creditCard.statement_day) continue

        const lockMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
        const alreadyLockedThisMonth = creditCard.statement_balance_locked_at?.startsWith(lockMonthKey)
        if (alreadyLockedThisMonth) continue

        const spending = getCreditCardSpending(creditCard)
        await updateAccount(creditCard.id, {
          statement_balance: spending,
          statement_paid_amount: 0,
          statement_balance_locked_at: getLocalDateString(today),
        })
      }
    }

    void lockStatementBalances()
  }, [creditCards, updateAccount])

  return (
    <WidgetDragContext.Provider value={{start:setDraggedWidget,drop:key=>{if(draggedWidget)reorderWidget(draggedWidget,key);setDraggedWidget(null)},end:()=>setDraggedWidget(null)}}>
    <div className="grid w-full min-w-0 gap-3 md:gap-4 overflow-x-hidden p-4 md:p-6 lg:grid-cols-2 2xl:grid-cols-3">
      <div className="hidden md:flex items-start justify-between gap-3 flex-wrap col-span-full">
        <div className="min-w-0 self-center">
          {/* The shell's row 2 already shows "Home" and the cycle, so the heading is for screen readers only:
              no greeting, and no second visible name for the page (LED-337; LED-181 item, OD-8). */}
          <h1 className="sr-only">Home</h1>
          <p className="text-muted-foreground text-meta">
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <DashboardWidgetSettingsSheet
            widgetOrder={widgetOrder}
            widgets={widgets}
            isDesktopDrag={isDesktopDrag}
            draggedWidget={draggedWidget}
            dropTargetWidget={dropTargetWidget}
            setDraggedWidget={setDraggedWidget}
            setDropTargetWidget={setDropTargetWidget}
            moveWidget={moveWidget}
            reorderWidget={reorderWidget}
            toggleWidget={toggle}
            setWidgetControlRef={setWidgetControlRef}
          />
          {/* The phone's Add is the FAB; this row is already desktop-only. */}
          <TransactionKindMenu
            onSelect={openAddTransactionModal}
            onQuickLog={openQuickLog}
            onCaptureReceipt={openReceiptCapture}
            trigger={
              <Button size="sm" className="gap-2 shrink-0 max-md:hidden">
                <Plus className="w-4 h-4" />
                Add transaction
              </Button>
            }
          />
        </div>
      </div>

      {loadFailed && !loading && (
        <div className="col-span-full" style={{ order: -1 }}>
          <InlineLoadError
            message="Some of your data didn't load, so totals below may be incomplete."
            onRetry={retryFailedSources}
          />
        </div>
      )}

      {(loading || !loadFailed) && (
        <div className="col-span-full empty:hidden" style={{ order: 0 }}>
          <DashboardFirstRunChecklist
            accounts={accounts}
            transactions={transactions}
            onAddTransaction={openAddTransactionModal}
            onQuickLog={openQuickLog}
            onCaptureReceipt={openReceiptCapture}
            loading={loading}
          />
        </div>
      )}

      {!phone && visibleAlerts.length > 0 && (
        <div className="col-span-full" style={{ order: 1 }}>
          <h2 className="text-sm font-semibold">Needs attention</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">Warnings and commitments for {monthLabel}</p>
        </div>
      )}

      {!phone && visibleAlerts.length > 0 && (
        <div className="space-y-2 col-span-full" style={{ order: 2 }}>
          {visibleAlerts.map((alert) => (
            <div
              key={alert.id}
              className={cn(
                'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm',
                alert.type === 'budget_exceeded'
                  ? 'border-destructive/30 bg-destructive/5 text-destructive'
                  : 'border-input bg-expense-container text-expense'
              )}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="flex-1">{alert.message}</span>
              <button
                type="button"
                aria-label="Dismiss warning"
                onClick={() => dismissAlert(alert.id)}
                className="rounded-full focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <X className="w-3.5 h-3.5 opacity-60 hover:opacity-100" />
              </button>
            </div>
          ))}
        </div>
      )}

      {!phone && widgets.upcomingBills && (
        <DashboardWidgetBoundary widget="upcomingBills" style={widgetGridStyle('upcomingBills')}>
          <DashboardUpcomingBillsCard
            bills={upcomingBills}
            isCurrentMonth={isCurrentMonth}
            monthLabel={monthLabel}
            loading={loading}
            unavailable={txUnread || accountsUnread}
            onPay={payBill}
            style={widgetGridStyle('upcomingBills')}
          />
        </DashboardWidgetBoundary>
      )}

      {widgets.stats && (
        <DashboardWidgetBoundary widget="stats" style={widgetGridStyle('stats')}>
          <section className="md:hidden rounded-3xl bg-card px-4 pt-4 pb-4" style={widgetGridStyle('stats')}>
            <button className="w-full text-left" onClick={()=>setDetailView('balance')}><span className="text-xs text-muted-foreground">Net worth</span><p className="money text-figure-lg leading-none mt-1.5">{loading ? '…' : accountsUnread ? UNREAD : formatCurrency(stats.totalBalance,currency)}</p>{!loading && stats.scheduledNetWorth !== 0 && <p className="text-xs mt-1.5 text-muted-foreground">{afterScheduledLabel(stats.scheduledNetWorth,currency,formatCurrency)}</p>}</button>
            {/* Only when there is a notice: an empty wrapper still takes its margin (LED-202). */}
            {!loading && stats.excludedCurrencies.length > 0 && <div className="mt-2"><UnratedCurrencyNotice currencies={stats.excludedCurrencies} subject="balances" /></div>}
            <div className="grid grid-cols-2 gap-2 mt-4">{([{view:'income',label:'In',Icon:ArrowDownLeft,value:stats.income,upcoming:stats.upcomingIncome,tone:'income'},{view:'expenses',label:'Out',Icon:ArrowUpRight,value:stats.expenses,upcoming:stats.upcomingExpenses,tone:'expense'}] as const).map(item=><button key={item.view} className="text-left rounded-lg px-3 py-2.5 min-w-0" style={{background:'var(--'+item.tone+'-container)',color:'var(--'+item.tone+')'}} onClick={()=>setDetailView(item.view)}><span className="flex items-center gap-1 text-xs font-medium"><item.Icon className="size-3.5" aria-hidden="true" />{item.label}</span><p className="money text-base mt-1 truncate">{loading?'…':txUnread?UNREAD:formatCurrency(item.value,currency)}</p>{!loading && item.upcoming > 0 && <p className="text-2xs mt-0.5 truncate">+ {formatCurrency(item.upcoming,currency)} scheduled</p>}</button>)}</div>
            {!loading && stats.excludedFlowCurrencies.length > 0 && <div className="mt-2"><UnratedCurrencyNotice currencies={stats.excludedFlowCurrencies} subject="income and expenses" /></div>}
          </section>
          <div className="hidden md:grid gap-4 grid-cols-3 col-span-full" style={widgetGridStyle('stats')}>
            <StatCard
              title="Net worth"
              value={accountsUnread ? UNREAD : formatCurrency(stats.totalBalance, currency)}
              sub={accountsUnread ? "Couldn't load your accounts" : withAfterScheduled(netWorthSub, stats.scheduledNetWorth, currency)}
              subTone={netWorthTone}
              note={<UnratedCurrencyNotice currencies={stats.excludedCurrencies} subject="balances" />}
              variant="balance"
              loading={loading}
              onClick={() => setDetailView('balance')}
              className="animate-fade-up"
            />
            <StatCard
              title="Monthly income"
              value={txUnread ? UNREAD : formatCurrency(stats.income, currency)}
              className="animate-fade-up anim-delay-1"
              sub={txUnread ? "Couldn't load your transactions" : withScheduled(loadFailed ? periodLabel : comparisons.income.text, stats.upcomingIncome, currency)}
              subTone={loadFailed ? 'neutral' : comparisons.income.tone}
              note={<UnratedCurrencyNotice currencies={stats.excludedFlowCurrencies} subject="income and expenses" />}
              variant="income"
              loading={loading}
              onClick={() => setDetailView('income')}
            />
            <StatCard
              title="Monthly expenses"
              value={txUnread ? UNREAD : formatCurrency(stats.expenses, currency)}
              sub={txUnread ? "Couldn't load your transactions" : withScheduled(loadFailed ? periodLabel : comparisons.expenses.text, stats.upcomingExpenses, currency)}
              subTone={loadFailed ? 'neutral' : comparisons.expenses.tone}
              note={<UnratedCurrencyNotice currencies={stats.excludedFlowCurrencies} subject="income and expenses" />}
              variant="expense"
              loading={loading}
              onClick={() => setDetailView('expenses')}
              className="animate-fade-up anim-delay-2"
            />

          </div>
        </DashboardWidgetBoundary>
      )}

      {/* Same order as stats and next in the DOM, so it always sits right under net worth. */}
      {phone && (
        <DashboardAttentionCard
          alerts={visibleAlerts}
          onDismiss={dismissAlert}
          bills={upcomingBills}
          billsEnabled={widgets.upcomingBills}
          loading={loading}
          onPay={payBill}
          isCurrentMonth={isCurrentMonth}
          monthLabel={monthLabel}
          style={widgetGridStyle('stats')}
        />
      )}

      {widgets.creditCards && creditCards.length > 0 && (
        <DashboardWidgetBoundary widget="creditCards" style={widgetGridStyle('creditCards')}>
          <DashboardCreditCardMonitor
            creditCards={creditCardsWithState}
            style={widgetGridStyle('creditCards')}
          />
        </DashboardWidgetBoundary>
      )}

      {widgets.cashflowChart && (
        <DashboardWidgetBoundary widget="cashflowChart" style={widgetGridStyle('cashflowChart')}>
          <DashboardCashFlowChart
            chartPeriod={chartPeriod}
            setChartPeriod={setChartPeriod}
            cashFlowData={cashFlowData}
            currency={currency}
            currencySymbol={currencySymbol}
            loading={loading}
            unavailable={txUnread}
            monthLabel={monthLabel}
            excludedCurrencies={excludedCashFlowCurrencies}
            style={widgetGridStyle('cashflowChart')}
          />
        </DashboardWidgetBoundary>
      )}

      <div className="contents">
        {widgets.categoryPie && (
          <DashboardWidgetBoundary widget="categoryPie" style={widgetGridStyle('categoryPie')}>
            <DashboardCategoryPieCard
              expensesByCategory={expensesByCategory}
              excludedCurrencies={expensesByCategoryExcluded}
              monthLabel={monthLabel}
              currency={currency}
              loading={loading}
              unavailable={txUnread}
              onClick={() => setDetailView('categories')}
              style={widgetGridStyle('categoryPie')}
            />
          </DashboardWidgetBoundary>
        )}

        {widgets.recentTransactions && (
          <DashboardWidgetBoundary widget="recentTransactions" style={widgetGridStyle('recentTransactions')}>
            <DashboardRecentTransactionsCard
              recentTransactions={recentTx}
              isCurrentMonth={isCurrentMonth}
              monthLabel={monthLabel}
              loading={loading}
              unavailable={txUnread}
              style={widgetGridStyle('recentTransactions')}
            />
          </DashboardWidgetBoundary>
        )}
      </div>

      <div className="contents">
        {widgets.budgets && budgets.length > 0 && (
          <DashboardWidgetBoundary widget="budgets" style={widgetGridStyle('budgets')}>
            <RefreshingRegion
              refreshing={budgetsRefreshing}
              label={`Loading ${monthLabel}…`}
              style={widgetGridStyle('budgets')}
            >
              <DashboardBudgetProgressCard budgets={budgets} monthLabel={monthLabel} />
            </RefreshingRegion>
          </DashboardWidgetBoundary>
        )}
      </div>

      <div className="contents">
        {widgets.cashflowForecast && (
          <DashboardWidgetBoundary widget="cashflowForecast" style={widgetGridStyle('cashflowForecast')}>
            <DashboardCashFlowForecastCard
              forecast={cashFlowForecast}
              currentBalance={stats.totalBalance}
              currency={currency}
              isCurrentMonth={isCurrentMonth}
              monthLabel={monthLabel}
              loading={loading}
              unavailable={txUnread || accountsUnread}
              style={widgetGridStyle('cashflowForecast')}
            />
          </DashboardWidgetBoundary>
        )}
      </div>

      <DashboardDetailDialogs
        detailView={detailView}
        setDetailView={setDetailView}
        accounts={accounts}
        monthLabel={monthLabel}
        monthIncomeTx={monthIncomeTx}
        monthExpenseTx={monthExpenseTx}
        expenseCategoryDetails={expenseCategoryDetails}
        categoryExcludedCurrencies={expensesByCategoryExcluded}
        stats={stats}
        currency={currency}
      />
    </div>
    </WidgetDragContext.Provider>
  )
}
