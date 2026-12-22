import { useMemo } from 'react'
import {
  getCurrentCycleMonthKey,
  getCustomMonthRange,
  getLocalDateString,
  groupExpensesByCategory,
} from '@/lib/utils'
import { activeRecurringRows, addRecurringInterval, computeNextDueDate } from '@/lib/recurringTransactions'
import { buildCycleSpending, paydaysInCycle } from '@/lib/cycleSpending'
import {
  getCreditCardSpending,
  getCreditUtilizationPct,
  daysUntilDayOfMonth,
  nextDayOfMonthDate,
} from '@/lib/creditCards'
import { summarizeBalances } from '@/lib/accountsOverview'
import { sumConverted } from '@/lib/convertedTotals'
import { countedEnd, countsYet } from '@/lib/countsYet'
import { scheduledNetWorth } from '@/lib/scheduledBalances'
import { dashboardComparisons } from '@/lib/dashboardComparison'
import { amountInCurrency, type ConvertFn, type RateTable } from '@/lib/exchangeRates'
import { buildUpcomingLoanBills } from '@/lib/loanInstallments'
import { buildCashFlowForecast, type CashFlowForecast, type CashFlowForecastItem as ForecastItem } from '@/lib/cashFlowForecast'
import type { Account, Category, LoanPaymentAllocation, LoanPurchase, Transaction } from '@/types'

export type DashboardChartPeriod = 'cycle' | 'quarterly' | 'yearly'
export type DashboardCashFlowPoint = {
  label: string
  income: number
  expenses: number
}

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

export type UpcomingBill = {
  key: string
  source: 'recurring' | 'loan' | 'card'
  type: 'income' | 'expense'
  title: string
  amount: number
  currency: string
  /** `amount` in the base currency, or null when no rate converts it. */
  converted: number | null
  nextDue: Date
  daysUntil: number | null
  /** The loan or card this bill pays, with the amount and due date the form opens on (Pay now, LED-145). */
  payment: { accountId: string; amount: number; date: string; kind: 'loan-repayment' | 'card-payment' } | null
}

export type CashFlowForecastItem = ForecastItem<RecurringTransaction>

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

function createDateAtLocalMidnight(date: string) {
  return new Date(`${date}T00:00:00`)
}

function addMonthsToKey(monthKey: string, delta: number) {
  const [year, month] = monthKey.split('-').map(Number)
  const value = new Date(year, month - 1 + delta, 1)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}`
}

/** The cycles up to the one on screen, oldest first. */
function getCashFlowPeriods(chartPeriod: DashboardChartPeriod, selectedMonth: string, startDay: number) {
  const monthCount = chartPeriod === 'yearly' ? 12 : 3
  return Array.from({ length: monthCount }, (_, index) => {
    const key = addMonthsToKey(selectedMonth, index - monthCount + 1)
    const range = getCustomMonthRange(key, startDay)
    const [year, month] = key.split('-').map(Number)
    return {
      label: new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'short' }),
      start: range.start,
      end: range.end,
    }
  })
}

/** How far past today Coming up looks, so rent on the 1st shows on the 22nd (LED-365). */
const COMING_UP_DAYS = 30

function buildRecurringBills(
  recurringSeries: RecurringTransaction[],
  start: Date,
  end: Date,
  floor: Date,
  isCurrentMonth: boolean,
  today: Date,
  toBase: (row: { amount: number; currency: string; exchange_rate: number | null }) => number | null,
) {
  const bills: UpcomingBill[] = []

  for (const tx of recurringSeries) {
    const nextDue = computeNextDueDate(tx.date, tx.recurrence_interval, floor)

    if (nextDue > end) continue
    if (nextDue < start) continue
    if (tx.recurrence_end_date && nextDue > createDateAtLocalMidnight(tx.recurrence_end_date)) continue

    bills.push({
      key: tx.id,
      source: 'recurring',
      type: tx.type === 'income' ? 'income' : 'expense',
      title: tx.description,
      amount: tx.amount,
      currency: tx.currency,
      converted: toBase({ amount: tx.amount, currency: tx.currency, exchange_rate: tx.exchange_rate ?? null }),
      nextDue,
      daysUntil: isCurrentMonth ? Math.round((nextDue.getTime() - today.getTime()) / 86400000) : null,
      payment: null,
    })
  }

  return bills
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
    const scheduledIncome: Transaction[] = []
    const scheduledExpenses: Transaction[] = []

    for (const tx of monthTransactions) {
      if (!countsYet(tx.date, today)) {
        if (tx.type === 'income') scheduledIncome.push(tx)
        else if (tx.type === 'expense') scheduledExpenses.push(tx)
        continue
      }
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
      scheduledIncome,
      scheduledExpenses,
    }
  }, [monthTransactions, today])

  const stats = useMemo<DashboardStatsSummary>(() => {
    const balanceSummary = summarizeBalances(accounts, baseCurrency, convert)
    const incomeResult = sumConverted(monthTransactionGroups.income, baseCurrency, rateTable)
    const expensesResult = sumConverted(monthTransactionGroups.expenses, baseCurrency, rateTable)
    const upcomingIncomeResult = sumConverted(monthTransactionGroups.scheduledIncome, baseCurrency, rateTable)
    const upcomingExpensesResult = sumConverted(monthTransactionGroups.scheduledExpenses, baseCurrency, rateTable)
    const excludedFlowCurrencies = [...new Set([
      ...incomeResult.excludedCurrencies,
      ...expensesResult.excludedCurrencies,
      ...upcomingIncomeResult.excludedCurrencies,
      ...upcomingExpensesResult.excludedCurrencies,
    ])].sort()

    return {
      totalBalance: balanceSummary.netWorth,
      ...balanceSummary,
      income: incomeResult.total,
      expenses: expensesResult.total,
      net: incomeResult.total - expensesResult.total,
      upcomingIncome: upcomingIncomeResult.total,
      upcomingExpenses: upcomingExpensesResult.total,
      excludedFlowCurrencies,
      scheduledNetWorth: scheduledNetWorth(accounts, transactions, today, baseCurrency, convert),
    }
  }, [accounts, transactions, today, baseCurrency, convert, rateTable, monthTransactionGroups])

  const { cashFlowData, excludedCashFlowCurrencies } = useMemo(() => {
    const periods = getCashFlowPeriods(chartPeriod, selectedMonth, startDay)
    const excluded = new Set<string>()

    const cashFlowData = periods.map(({ label, start, end }) => {
      const counted = countedEnd(end, today)
      const periodTx = transactions.filter((tx) => tx.date >= start && tx.date <= counted)
      const incomeResult = sumConverted(periodTx.filter((tx) => tx.type === 'income'), baseCurrency, rateTable)
      const expensesResult = sumConverted(periodTx.filter((tx) => tx.type === 'expense'), baseCurrency, rateTable)
      for (const code of [...incomeResult.excludedCurrencies, ...expensesResult.excludedCurrencies]) excluded.add(code)

      return {
        label,
        income: incomeResult.total,
        expenses: expensesResult.total,
      }
    })

    // Cycles from before the first entry say nothing, so the average and the bars start where the records do.
    const first = cashFlowData.findIndex((row) => row.income > 0 || row.expenses > 0)
    return { cashFlowData: first > 0 ? cashFlowData.slice(first) : cashFlowData, excludedCashFlowCurrencies: [...excluded].sort() }
  }, [transactions, chartPeriod, selectedMonth, startDay, baseCurrency, rateTable, today])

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

  const upcomingBills = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const start = createDateAtLocalMidnight(monthStart)
    const cycleEnd = createDateAtLocalMidnight(monthEnd)
    const horizon = new Date(today)
    horizon.setDate(horizon.getDate() + COMING_UP_DAYS)
    const end = isCurrentMonth && horizon > cycleEnd ? horizon : cycleEnd
    const floor = isCurrentMonth ? today : start
    const toBase = (row: { amount: number; currency: string; exchange_rate: number | null }) => amountInCurrency(row, baseCurrency, rateTable)
    const loanAccountIds = new Set(accounts.filter((account) => account.type === 'loan').map((account) => account.id))
    const recurring = activeRecurringRows(transactions).filter(
      (tx) => tx.type === 'income' || (tx.type === 'expense' && !loanAccountIds.has(tx.to_account_id ?? ''))
    )
    const bills: UpcomingBill[] = buildRecurringBills(recurring, start, end, floor, isCurrentMonth, today, toBase)
    for (const loan of buildUpcomingLoanBills(accounts, loanPurchases, loanAllocations, start, end, isCurrentMonth, today)) {
      bills.push({
        key: loan.key,
        source: 'loan',
        type: 'expense',
        title: loan.title,
        amount: loan.amount,
        currency: loan.currency,
        converted: toBase({ amount: loan.amount, currency: loan.currency, exchange_rate: null }),
        nextDue: loan.nextDue,
        daysUntil: loan.daysUntil,
        payment: loan.payment && { ...loan.payment, kind: 'loan-repayment' },
      })
    }
    // What a card's next due date asks for: the rest of its statement, or the balance when none is recorded.
    if (isCurrentMonth) {
      for (const card of accounts) {
        const nextDue = card.type === 'credit_card' ? nextDayOfMonthDate(card.due_day, today) : null
        if (!nextDue || nextDue > end) continue
        const amount = card.statement_balance == null
          ? getCreditCardSpending(card)
          : Math.max(0, card.statement_balance - (card.statement_paid_amount ?? 0))
        if (amount <= 0) continue
        bills.push({
          key: `card:${card.id}`,
          source: 'card',
          type: 'expense',
          title: `${card.name} payment`,
          amount,
          currency: card.currency,
          converted: toBase({ amount, currency: card.currency, exchange_rate: null }),
          nextDue,
          daysUntil: Math.round((nextDue.getTime() - today.getTime()) / 86400000),
          payment: { accountId: card.id, amount, date: getLocalDateString(today), kind: 'card-payment' },
        })
      }
    }

    // A payday comes before the bills due the same day.
    return bills.sort((left, right) =>
      left.nextDue.getTime() - right.nextDue.getTime() || Number(right.type === 'income') - Number(left.type === 'income'))
  }, [accounts, transactions, loanPurchases, loanAllocations, monthStart, monthEnd, isCurrentMonth, baseCurrency, rateTable])

  const spending = useMemo(
    () => buildCycleSpending(transactions, selectedMonth, startDay, today, baseCurrency, rateTable),
    [transactions, selectedMonth, startDay, today, baseCurrency, rateTable]
  )

  // Salary and repeating income that arrived, and each date a repeating income is still due this cycle.
  const paydays = useMemo(() => {
    const salary = new Set(categories.filter((category) => category.counts_as_salary).map((category) => category.id))
    const rows = monthTransactions.map((tx) => ({
      type: tx.type as string,
      date: tx.date,
      payday: tx.is_recurring || salary.has(tx.category_id ?? ''),
    }))
    const end = createDateAtLocalMidnight(monthEnd)
    for (const tx of activeRecurringRows(transactions)) {
      if (tx.type !== 'income') continue
      const last = tx.recurrence_end_date ? createDateAtLocalMidnight(tx.recurrence_end_date) : end
      let due = addRecurringInterval(createDateAtLocalMidnight(tx.date), tx.recurrence_interval)
      while (due <= end && due <= last) {
        rows.push({ type: 'income', date: getLocalDateString(due), payday: true })
        due = addRecurringInterval(due, tx.recurrence_interval)
      }
    }
    return paydaysInCycle(rows, selectedMonth, startDay)
  }, [categories, monthTransactions, transactions, monthEnd, selectedMonth, startDay])

  const cashFlowForecast = useMemo<DashboardCashFlowForecast>(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const cycleStart = createDateAtLocalMidnight(monthStart)
    const cycleEnd = createDateAtLocalMidnight(monthEnd)
    const floor = isCurrentMonth
      ? (() => {
          const tomorrow = new Date(today)
          tomorrow.setDate(tomorrow.getDate() + 1)
          return tomorrow
        })()
      : cycleStart

    const recurringSeries = activeRecurringRows(transactions).filter(
      (tx) => tx.type === 'income' || tx.type === 'expense'
    )

    // The balance is already in the base currency, so each occurrence converts into it (LED-310).
    return buildCashFlowForecast({
      series: recurringSeries,
      cycleStart,
      cycleEnd,
      floor,
      currentBalance: stats.totalBalance,
      baseCurrency,
      table: rateTable,
    })
  }, [transactions, monthStart, monthEnd, isCurrentMonth, stats.totalBalance, baseCurrency, rateTable])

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
        const reminderDays = account.payment_reminder_days ?? 3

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
          paymentReminder: dueCountdown !== null && dueCountdown <= reminderDays && remainingToPay > 0,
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
