import { useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useOutletContext } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useNotify } from '@/contexts/notificationState'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { converterTo } from '@/lib/exchangeRates'
import { useAccounts } from '@/hooks/useAccounts'
import { useTransactions } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { useLoanPurchases } from '@/hooks/useLoanPurchases'
import { useBudgets } from '@/hooks/useBudgets'
import { useDashboardData, type DashboardChartPeriod } from '@/hooks/useDashboardData'
import { useDashboardPrefs, type DashboardWidgetKey } from '@/hooks/useDashboardPrefs'
import { useSpendingAlerts } from '@/hooks/useSpendingAlerts'
import { usePreferences } from '@/hooks/usePreferences'
import { useFlipReorder } from '@/hooks/useFlipReorder'
import { useLocalDate } from '@/hooks/useLocalDate'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import { getLocalDateString } from '@/lib/utils'
import { useCycle } from '@/contexts/cycleState'
import { cycleDaysLeft } from '@/lib/budgetSummary'
import type { UpcomingBill } from '@/lib/comingUp'
import { netWorthChangeLabel } from '@/lib/dashboardComparison'
import { widgetSpans } from '@/lib/dashboardLayout'
import { previousCycleKey } from '@/lib/periodCompare'
import { Button } from '@/components/ui/button'
import { InlineLoadError } from '@/components/ui/error-state'
import { RefreshingRegion } from '@/components/ui/refreshing-region'
import { DashboardWidgetBoundary } from '@/components/dashboard/DashboardWidgetBoundary'
import type { Budget } from '@/types'
import { DashboardDetailDialogs, type DashboardDetailView } from '@/components/dashboard/DashboardDetailDialogs'
import { DashboardWidgetSettingsSheet } from '@/components/dashboard/DashboardWidgetSettingsSheet'
import { DashboardCreditCardMonitor } from '@/components/dashboard/DashboardCreditCardMonitor'
import { DashboardSpendingCard } from '@/components/dashboard/DashboardSpendingCard'
import { DashboardNetWorthCard } from '@/components/dashboard/DashboardNetWorthCard'
import { DashboardCategoryCard } from '@/components/dashboard/DashboardCategoryCard'
import { DashboardRecentTransactionsCard } from '@/components/dashboard/DashboardRecentTransactionsCard'
import { DashboardBudgetProgressCard } from '@/components/dashboard/DashboardBudgetProgressCard'
import { DashboardComingUpCard } from '@/components/dashboard/DashboardComingUpCard'
import { DashboardAlertBanner } from '@/components/dashboard/DashboardAlertBanner'
import { DashboardFirstRunChecklist } from '@/components/dashboard/DashboardFirstRunChecklist'
import type { AppLayoutContext } from '@/components/layout/AppLayout'
import { PageActions } from '@/components/layout/PageActions'
import { TransactionKindMenu } from '@/components/transactions/TransactionKindMenu'

function formatMonth(key: string, options: Intl.DateTimeFormatOptions) {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en-US', options)
}

const NO_BUDGETS: Budget[] = []
/** One column on phones, two on tablets, twelve on desktop, where each card takes the span widgetSpans packs. */
const CELL = 'lg:[grid-column:span_var(--span)]'
const WIDE_CELL = `md:col-span-2 ${CELL}`

export default function DashboardPage() {
  const { openAddTransactionModal, openQuickLog, openReceiptCapture, settingUp, recurringDone } = useOutletContext<AppLayoutContext>()
  const { profile } = useAuth()
  const currency = profile?.default_currency ?? 'USD'
  const { table: rateTable } = useExchangeRates()
  const convertToDefault = useMemo(() => converterTo(rateTable, currency), [rateTable, currency])
  const { accounts, loading: accountsLoading, error: accountsError, refetch: refetchAccounts, closeCardStatements } = useAccounts()
  const { transactions, loading: txLoading, error: txError, refetch: refetchTransactions } = useTransactions()
  const { categories } = useCategories()
  const { purchases: loanPurchases, allocations: loanAllocations, loading: loansLoading, error: loansError, refetch: refetchLoans } = useLoanPurchases()
  const { startDay, selectedMonth } = useCycle()
  const { budgets, refreshing: budgetsRefreshing } = useBudgets({ selectedMonth, startDay })
  const [chartPeriod, setChartPeriod] = useState<DashboardChartPeriod>('cycle')
  const [detailView, setDetailView] = useState<DashboardDetailView>(null)

  const {
    monthStart,
    monthEnd,
    isCurrentMonth,
    stats,
    comparisons,
    spending,
    paydays,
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

  const monthLabel = formatMonth(selectedMonth, { month: 'long', year: 'numeric' })
  const loading = accountsLoading || txLoading || loansLoading
  // Figures below are sums over these sources; a failed source would read as zero, so say so once.
  const loadFailed = !!(accountsError || txError || loansError)
  // A failed read with nothing to show is unknown, not zero: those figures and cards say so instead.
  const accountsUnread = !!accountsError && accounts.length === 0
  const txUnread = !!txError && transactions.length === 0
  const cycleNames = {
    current: formatMonth(selectedMonth, { month: 'long' }),
    previous: formatMonth(previousCycleKey(selectedMonth), { month: 'long' }),
  }
  // A failed read would make the change false, so the card names what net worth is instead (LED-340).
  const netWorthChange = loadFailed
    ? null
    : netWorthChangeLabel(comparisons.netWorthChange, currency, isCurrentMonth ? 'this cycle' : `in ${monthLabel}`)
  const retryFailedSources = () => {
    if (accountsError) void refetchAccounts()
    if (txError) void refetchTransactions()
    if (loansError) void refetchLoans()
  }
  const { widgets, widgetOrder, toggle, moveWidget, reorderWidget } = useDashboardPrefs()
  const { prefs } = usePreferences()
  const daysLeft = cycleDaysLeft(monthStart, monthEnd, getLocalDateString())
  // While a new cycle loads the budgets on screen belong to the previous one; don't alert on them.
  const alerts = useSpendingAlerts(budgetsRefreshing ? NO_BUDGETS : budgets, transactions, prefs.largeTransactionThreshold, daysLeft)
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set())
  const [draggedWidget, setDraggedWidget] = useState<DashboardWidgetKey | null>(null)
  const [dropTargetWidget, setDropTargetWidget] = useState<DashboardWidgetKey | null>(null)
  const wide = useMediaQuery('(min-width: 768px)')

  const visibleAlerts = alerts.filter((alert) => !dismissedAlerts.has(alert.id))
  const dismissAlert = (id: string) => setDismissedAlerts((state) => new Set([...state, id]))
  const pay = (payment: NonNullable<UpcomingBill['payment']>) =>
    openAddTransactionModal(payment.kind, {
      targetAccountId: payment.accountId,
      prefill: { amount: payment.amount, date: payment.date },
    })
  const setWidgetControlRef = useFlipReorder(widgetOrder)

  // Cards with nothing to show (no budget, no credit card) give their columns to the rest of the row.
  const spans = widgetSpans(widgetOrder.filter((key) =>
    widgets[key] && (key !== 'budgets' || budgets.length > 0) && (key !== 'creditCards' || creditCards.length > 0)))
  const widgetGridStyle = (key: DashboardWidgetKey) =>
    ({ order: 10 + widgetOrder.indexOf(key), '--span': spans[key] ?? 12 }) as React.CSSProperties

  // The database closes the statements whose day has come (LED-410). Recurring entries go first, so that a statement
  // holds the ones that were due by then.
  const today = useLocalDate()
  const { isOnline } = useNetworkStatus()
  const notify = useNotify()
  const hasStatementDay = creditCards.some((card) => card.statement_day !== null)
  useEffect(() => {
    if (!recurringDone || !isOnline || !hasStatementDay) return
    const run = async () => {
      const { error } = await closeCardStatements(today)
      if (!error) return
      notify({
        severity: 'failure',
        title: "Couldn't close your card statements",
        body: error,
        action: { label: 'Retry', run: () => void run() },
      })
    }
    void run()
  }, [recurringDone, isOnline, hasStatementDay, today, closeCardStatements, notify])

  if (settingUp) {
    return (
      <DashboardFirstRunChecklist
        hasAccount={accounts.length > 0}
        onAddTransaction={openAddTransactionModal}
        onQuickLog={openQuickLog}
        onCaptureReceipt={openReceiptCapture}
      />
    )
  }

  const customize = (
    <DashboardWidgetSettingsSheet
      widgetOrder={widgetOrder}
      widgets={widgets}
      isDesktopDrag={wide}
      draggedWidget={draggedWidget}
      dropTargetWidget={dropTargetWidget}
      setDraggedWidget={setDraggedWidget}
      setDropTargetWidget={setDropTargetWidget}
      moveWidget={moveWidget}
      reorderWidget={reorderWidget}
      toggleWidget={toggle}
      setWidgetControlRef={setWidgetControlRef}
    />
  )

  return (
    <div className="page-shell grid min-w-0 grid-cols-1 gap-4 pb-4 md:grid-cols-2 md:gap-5 md:pb-8 lg:grid-cols-12">
      {/* The phone's Add is the button above the tabs, and its Customize sits in the top bar. */}
      {wide ? (
        <PageActions>
          {customize}
          <TransactionKindMenu
            onSelect={openAddTransactionModal}
            onQuickLog={openQuickLog}
            onCaptureReceipt={openReceiptCapture}
            trigger={<Button className="shrink-0"><Plus />Add transaction</Button>}
          />
        </PageActions>
      ) : customize}

      {loadFailed && !loading && (
        <div className="col-span-full" style={{ order: -1 }}>
          <InlineLoadError
            message="Some of your data didn't load, so totals below may be incomplete."
            onRetry={retryFailedSources}
          />
        </div>
      )}

      {widgets.cashflowChart && (
        <DashboardWidgetBoundary widget="cashflowChart" style={widgetGridStyle('cashflowChart')}>
          <DashboardSpendingCard
            period={chartPeriod}
            onPeriodChange={setChartPeriod}
            spending={spending}
            paydays={paydays}
            cycles={cashFlowData}
            names={cycleNames}
            isCurrentMonth={isCurrentMonth}
            currency={currency}
            loading={loading}
            unavailable={txUnread}
            excludedCurrencies={chartPeriod === 'cycle' ? spending.excludedCurrencies : excludedCashFlowCurrencies}
            className={WIDE_CELL}
            style={widgetGridStyle('cashflowChart')}
          />
        </DashboardWidgetBoundary>
      )}

      {/* Above everything from md; under the first card on phones, where it shares that card's order. */}
      <DashboardAlertBanner alerts={visibleAlerts} onDismiss={dismissAlert} className="order-10 col-span-full md:order-2" />

      {widgets.stats && (
        <DashboardWidgetBoundary widget="stats" style={widgetGridStyle('stats')}>
          <DashboardNetWorthCard
            stats={stats}
            change={netWorthChange}
            forecast={cashFlowForecast}
            isCurrentMonth={isCurrentMonth}
            cycleEnd={monthEnd}
            currency={currency}
            loading={loading}
            accountsUnread={accountsUnread}
            txUnread={txUnread}
            onOpen={setDetailView}
            className={CELL}
            style={widgetGridStyle('stats')}
          />
        </DashboardWidgetBoundary>
      )}

      {widgets.upcomingBills && (
        <DashboardWidgetBoundary widget="upcomingBills" style={widgetGridStyle('upcomingBills')}>
          <DashboardComingUpCard
            bills={upcomingBills}
            isCurrentMonth={isCurrentMonth}
            monthLabel={monthLabel}
            loading={loading}
            unavailable={txUnread || accountsUnread}
            currency={currency}
            onPay={pay}
            className={CELL}
            style={widgetGridStyle('upcomingBills')}
          />
        </DashboardWidgetBoundary>
      )}

      {widgets.budgets && budgets.length > 0 && (
        <DashboardWidgetBoundary widget="budgets" style={widgetGridStyle('budgets')}>
          <RefreshingRegion
            refreshing={budgetsRefreshing}
            label={`Loading ${monthLabel}…`}
            className={`min-w-0 [&>div:last-child]:h-full ${CELL}`}
            style={widgetGridStyle('budgets')}
          >
            <DashboardBudgetProgressCard budgets={budgets} monthLabel={monthLabel} cycleStart={monthStart} cycleEnd={monthEnd} />
          </RefreshingRegion>
        </DashboardWidgetBoundary>
      )}

      {widgets.creditCards && creditCards.length > 0 && (
        <DashboardWidgetBoundary widget="creditCards" style={widgetGridStyle('creditCards')}>
          <DashboardCreditCardMonitor
            creditCards={creditCardsWithState}
            onPay={(accountId) => openAddTransactionModal('card-payment', { targetAccountId: accountId })}
            className={CELL}
            style={widgetGridStyle('creditCards')}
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
            className={WIDE_CELL}
            style={widgetGridStyle('recentTransactions')}
          />
        </DashboardWidgetBoundary>
      )}

      {widgets.categoryPie && (
        <DashboardWidgetBoundary widget="categoryPie" style={widgetGridStyle('categoryPie')}>
          <DashboardCategoryCard
            expensesByCategory={expensesByCategory}
            excludedCurrencies={expensesByCategoryExcluded}
            monthLabel={monthLabel}
            currency={currency}
            loading={loading}
            unavailable={txUnread}
            onShowAll={() => setDetailView('categories')}
            className={WIDE_CELL}
            style={widgetGridStyle('categoryPie')}
          />
        </DashboardWidgetBoundary>
      )}

      <DashboardDetailDialogs
        detailView={detailView}
        setDetailView={setDetailView}
        accounts={accounts}
        cycle={{ start: monthStart, end: monthEnd }}
        monthIncomeTx={monthIncomeTx}
        monthExpenseTx={monthExpenseTx}
        expenseCategoryDetails={expenseCategoryDetails}
        categoryExcludedCurrencies={expensesByCategoryExcluded}
        stats={stats}
        comparisons={comparisons}
        currency={currency}
      />
    </div>
  )
}
