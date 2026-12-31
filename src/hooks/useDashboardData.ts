import { useMemo } from 'react'
import {
  getCurrentCycleMonthKey,
  getCustomMonthRange,
  getLocalDateString,
} from '@/lib/utils'
import { groupExpensesByCategory } from '@/lib/categoryBreakdown'
import { buildComingUp } from '@/lib/comingUp'
import { cycleTotals, recentCycles } from '@/lib/cycleTotals'
import { buildCycleSpending, cyclePaydays } from '@/lib/cycleSpending'
import {
  getCreditCardSpending,
  getCreditUtilizationPct,
  daysUntilDayOfMonth,
  paymentIsNear,
} from '@/lib/creditCards'
import { summarizeBalances } from '@/lib/accountsOverview'
import { countedEnd, countsYet } from '@/lib/countsYet'
import { scheduledNetWorth } from '@/lib/scheduledBalances'
import { dashboardComparisons } from '@/lib/dashboardComparison'
import type { ConvertFn, RateTable } from '@/lib/exchangeRates'
import { forecastCycle, type CashFlowForecast } from '@/lib/cashFlowForecast'
import type { Account, Category, LoanPaymentAllocation, LoanPurchase, Transaction } from '@/types'

export type DashboardChartPeriod = 'cycle' | 'quarterly' | 'yearly'

export type DashboardExpenseCategoryBreakdown = {
  name: string
  color: string
  icon: string
  amount: number
}

export type DashboardExpenseCategoryDetail = DashboardExpenseCategoryBreakdown & {
  categoryId: string | null
  percentage: number
  transactions: Transaction[]
}

export type DashboardStatsSummary = {
  totalBalance: number
  totalAssets: number
  totalLiabilities: number
  /** Currencies left out of the balance figures (no exchange rate). */
  excludedCurrencies: string[]
  income: number
  expenses: number
  net: number
  /** Income and expenses dated later in the cycle: scheduled, not yet counted above (LED-238). */
  upcomingIncome: number
  upcomingExpenses: number
  /** Currencies left out of income/expenses/net (no exchange rate); distinct from the balance figures above. */
  excludedFlowCurrencies: string[]
  /** What rows dated after today already added to `totalBalance`, which is stored (LED-251). */
  scheduledNetWorth: number
}

type RecurringTransaction = Transaction & {
  recurrence_interval: NonNullable<Transaction['recurrence_interval']>
}

export type DashboardCashFlowForecast = CashFlowForecast<RecurringTransaction>

export type CreditCardWithState = {
  acc: Account
  spending: number
  utilizationPct: number
  targetPct: number
  statementCountdown: number | null
  dueCountdown: number | null
  amountToPay: number
  paidAmount: number
  remainingToPay: number
  paymentReminder: boolean
  statementReminder: boolean
  nearLimit: boolean
}

export function useDashboardData({
  accounts,
  categories,
  transactions,
  loanPurchases,
  loanAllocations,
  chartPeriod,
  selectedMonth,
  startDay,
  baseCurrency,
  convert,
  rateTable = null,
}: {
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  loanPurchases: LoanPurchase[]
  loanAllocations: LoanPaymentAllocation[]
  chartPeriod: DashboardChartPeriod
  selectedMonth: string
  startDay: number
  baseCurrency: string
  /** Converts an amount in another currency into `baseCurrency`, or null when no rate does (LED-136). */
  convert?: ConvertFn
  /** The raw rate table income/expense totals convert with (LED-182); a transaction's own recorded rate wins over it. */
  rateTable?: RateTable | null
}) {
  const { start: monthStart, end: monthEnd } = useMemo(
    () => getCustomMonthRange(selectedMonth, startDay),
    [selectedMonth, startDay]
  )

  const isCurrentMonth = selectedMonth === getCurrentCycleMonthKey(startDay)
  // Rows dated after today are scheduled: listed, but kept out of the totals until their date (LED-238).
  const today = getLocalDateString()

  const monthTransactions = useMemo(
    () => transactions.filter((tx) => tx.date >= monthStart && tx.date <= monthEnd),
    [transactions, monthStart, monthEnd]
  )

  const categoryIdByName = useMemo(
    () => new Map(categories.map((category) => [category.name, category.id])),
    [categories]
  )

  const monthTransactionGroups = useMemo(() => {
    const income: Transaction[] = []
    const expenses: Transaction[] = []
    const expenseByCategory = new Map<string, Transaction[]>()

    for (const tx of monthTransactions) {
      if (!countsYet(tx.date, today)) continue
      if (tx.type === 'income') {
        income.push(tx)
        continue
      }

      if (tx.type === 'expense') {
        expenses.push(tx)
        const categoryKey = tx.category_id ?? '__uncategorized__'
        const existing = expenseByCategory.get(categoryKey)
        if (existing) {
          existing.push(tx)
        } else {
          expenseByCategory.set(categoryKey, [tx])
        }
      }
    }

    return {
      income,
      expenses,
      expenseByCategory,
    }
  }, [monthTransactions, today])

  const stats = useMemo<DashboardStatsSummary>(() => {
    const balanceSummary = summarizeBalances(accounts, baseCurrency, convert)
    const { excludedCurrencies: excludedFlowCurrencies, ...flow } = cycleTotals(transactions, { start: monthStart, end: monthEnd }, today, baseCurrency, rateTable)

    return {
      totalBalance: balanceSummary.netWorth,
      ...balanceSummary,
      ...flow,
      excludedFlowCurrencies,
      scheduledNetWorth: scheduledNetWorth(accounts, transactions, today, baseCurrency, convert),
    }
  }, [accounts, transactions, today, monthStart, monthEnd, baseCurrency, convert, rateTable])

  const { cycles: cashFlowData, excludedCurrencies: excludedCashFlowCurrencies } = useMemo(
    () => recentCycles(transactions, chartPeriod === 'yearly' ? 12 : 3, selectedMonth, startDay, today, baseCurrency, rateTable),
    [transactions, chartPeriod, selectedMonth, startDay, today, baseCurrency, rateTable]
  )

  const monthIncomeTx = useMemo(
    () => monthTransactionGroups.income,
    [monthTransactionGroups]
  )

  const monthExpenseTx = useMemo(
    () => monthTransactionGroups.expenses,
    [monthTransactionGroups]
  )

  // Uncapped: the pie card ranks and rolls the tail into Other itself above 12 categories (LED-149).
  // The currencies it leaves out for having no rate are named on the card itself (LED-224).
  const { rows: expensesByCategory, excludedCurrencies: expensesByCategoryExcluded } = useMemo(
    () => groupExpensesByCategory(transactions, categories, monthStart, countedEnd(monthEnd, today), Infinity, baseCurrency, rateTable),
    [transactions, categories, monthStart, monthEnd, baseCurrency, rateTable, today]
  )

  const recentTx = useMemo(() => monthTransactions.slice(0, 8), [monthTransactions])

  const expenseCategoryDetails = useMemo<DashboardExpenseCategoryDetail[]>(() => {
    return expensesByCategory.map((breakdown) => {
      const categoryId = categoryIdByName.get(breakdown.name) ?? null
      const categoryTransactions = monthTransactionGroups.expenseByCategory.get(categoryId ?? '__uncategorized__') ?? []
      const percentage = stats.expenses > 0 ? (breakdown.amount / stats.expenses) * 100 : 0

      return {
        ...breakdown,
        categoryId,
        percentage,
        transactions: categoryTransactions,
      }
    })
  }, [categoryIdByName, expensesByCategory, monthTransactionGroups, stats.expenses])

  const upcomingBills = useMemo(
    () => buildComingUp({
      accounts,
      transactions,
      loanPurchases,
      loanAllocations,
      cycle: { start: monthStart, end: monthEnd },
      today,
      baseCurrency,
      table: rateTable,
    }),
    [accounts, transactions, loanPurchases, loanAllocations, monthStart, monthEnd, today, baseCurrency, rateTable]
  )

  const spending = useMemo(
    () => buildCycleSpending(transactions, selectedMonth, startDay, today, baseCurrency, rateTable),
    [transactions, selectedMonth, startDay, today, baseCurrency, rateTable]
  )

  const paydays = useMemo(() => {
    const salary = new Set(categories.filter((category) => category.counts_as_salary).map((category) => category.id))
    return cyclePaydays(transactions, salary, selectedMonth, startDay)
  }, [categories, transactions, selectedMonth, startDay])

  // The balance is already in the base currency, so each occurrence converts into it (LED-310).
  const cashFlowForecast = useMemo<DashboardCashFlowForecast>(
    () => forecastCycle(transactions, { start: monthStart, end: monthEnd }, today, stats.totalBalance, baseCurrency, rateTable),
    [transactions, monthStart, monthEnd, today, stats.totalBalance, baseCurrency, rateTable]
  )

  const creditCards = useMemo(
    () => accounts.filter((account) => account.type === 'credit_card'),
    [accounts]
  )

  const creditCardsWithState = useMemo<CreditCardWithState[]>(
    () =>
      creditCards.map((account) => {
        const spending = getCreditCardSpending(account)
        const utilizationPct = getCreditUtilizationPct(account)
        const targetPct = account.utilization_target_pct ?? 30
        const statementCountdown = daysUntilDayOfMonth(account.statement_day)
        const dueCountdown = daysUntilDayOfMonth(account.due_day)
        const amountToPay = account.statement_balance ?? 0
        const paidAmount = account.statement_paid_amount ?? 0
        const remainingToPay = Math.max(amountToPay - paidAmount, 0)

        return {
          acc: account,
          spending,
          utilizationPct,
          targetPct,
          statementCountdown,
          dueCountdown,
          amountToPay,
          paidAmount,
          remainingToPay,
          paymentReminder: paymentIsNear(account),
          statementReminder: statementCountdown !== null && statementCountdown <= 2,
          nearLimit: utilizationPct >= targetPct,
        }
      }),
    [creditCards]
  )

  // Each stat card's reference point: the previous cycle, day for day while this one is open (LED-340).
  const comparisons = useMemo(
    () => dashboardComparisons(transactions, selectedMonth, startDay, today, baseCurrency, rateTable),
    [transactions, selectedMonth, startDay, today, baseCurrency, rateTable]
  )

  return {
    monthStart,
    monthEnd,
    spending,
    paydays,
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
  }
}
