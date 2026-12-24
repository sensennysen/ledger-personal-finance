import { useState, useMemo } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { ChevronDown, Download } from 'lucide-react'
import { useNotify } from '@/contexts/notificationState'
import { useTransactions } from '@/hooks/useTransactions'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { useAuth } from '@/contexts/AuthContext'
import { useExchangeRates } from '@/contexts/exchangeRatesState'
import { converterTo } from '@/lib/exchangeRates'
import { useCycle } from '@/contexts/cycleState'
import { getCustomReportRange, getReportRange, parseCustomRange, previousRangeOf } from '@/lib/reportCycle'
import {
  compareToPrevious,
  comparisonAgainst,
  convertedNetWorthEffect,
  formatComparison,
  likeForLikeWindows,
  previousCycleKey,
  summarizeRange,
} from '@/lib/periodCompare'
import { DEFAULT_LOOKBACK, firstEntryNote, getLookbackBuckets, lookbackNote, sinceFirstEntry, type Lookback, type LookbackBucket } from '@/lib/reportLookback'
import { formatCurrency, getCurrentCycleMonthKey, getLocalDateString } from '@/lib/utils'
import { countedEnd, countsYet, scheduledIn } from '@/lib/countsYet'
import { pdfText } from '@/lib/pdfText'
import { DEFAULT_DISPLAY_FORMAT } from '@/lib/displayFormat'
import { formatDateRange } from '@/lib/entryDate'
import { buildReportCsv, downloadCsv } from '@/lib/transactionCsv'
import { buildRunningBalanceMap } from '@/lib/runningBalance'
import { REPORT_COLUMNS, defaultColumns, exportColumns, type ReportColumn } from '@/lib/reportColumns'
import { resolveReportTab } from '@/lib/reportTabs'
import { buildMerchantBreakdown } from '@/lib/merchantBreakdown'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { PageActions, PhoneActions } from '@/components/layout/PageActions'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { InlineLoadError } from '@/components/ui/error-state'
import type { Transaction } from '@/types'
import { OverspendingCard } from '@/components/reports/OverspendingCard'
import { useOverspendingReport } from '@/hooks/useOverspendingReport'
import { useDeficitBehaviour } from '@/hooks/useDeficitBehaviour'
import { summarizeBalances } from '@/lib/accountsOverview'
import { UnratedCurrencyNotice } from '@/components/UnratedCurrencyNotice'
import { buildCategoryBreakdown, rollupBreakdown, type CategorySlice } from '@/lib/categoryBreakdown'
import { CategoryBarsCard } from '@/components/reports/CategoryBarsCard'
import { IncomeExpenseCard } from '@/components/reports/IncomeExpenseCard'
import { MerchantCard } from '@/components/reports/MerchantCard'
import { NetByMonthCard } from '@/components/reports/NetByMonthCard'
import { NetWorthCard } from '@/components/reports/NetWorthCard'
import { ReportDates } from '@/components/reports/ReportDates'
import { ReportSummaryCard } from '@/components/reports/ReportSummaryCard'
import { ReportTable } from '@/components/reports/ReportTable'
import { ReportTabs } from '@/components/reports/ReportTabs'

// ─── date helpers ─────────────────────────────────────────────────────────────

function localDateStr(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// ─── pdf export ──────────────────────────────────────────────────────────────

/** Same rollup as the on-screen card, so the PDF's shares add up to the whole. */
function pdfCategoryRows(categoryBreakdown: CategorySlice[]) {
  const { top, other } = rollupBreakdown(categoryBreakdown)
  return other ? [...top, { name: `Other - ${other.count} categories`, amount: other.amount }] : top
}

async function exportToPdf(
  transactions: Transaction[],
  totalIncome: number,
  totalExpenses: number,
  netChange: number,
  currency: string,
  dateRangeLabel: string,
  categoryBreakdown: CategorySlice[],
  merchantBreakdown: { displayName: string; amount: number; count: number }[],
  filenameLabel: string,
  columns: ReportColumn[],
  balanceMap: Map<string, number>,
) {
  // jsPDF's built-in Helvetica font only covers Latin-1, so Unicode currency
  // symbols (₱, €, £, ¥, …) render as garbled characters. Use the ISO currency
  // code display ("PHP 1,234.56") which is pure ASCII and always readable. For the same reason, and so a
  // report reads the same whoever opens it, the file ignores the number and date formats in Settings.
  const pdfFmt = (amount: number, code: string) =>
    pdfText(formatCurrency(amount, code, { currencyDisplay: 'code' }, DEFAULT_DISPLAY_FORMAT.numberLocale))

  // jsPDF and its table plugin (with html2canvas behind them) download on the first export (LED-317).
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 14

  // ── Header ──
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(30, 30, 30)
  doc.text('Expense report', margin, 20)

  doc.setFontSize(9)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(100, 100, 100)
  doc.text(`Period: ${dateRangeLabel}`, margin, 28)
  doc.text(`Generated: ${new Date().toLocaleDateString(undefined, { dateStyle: 'long' })}`, margin, 34)

  // ── Summary boxes ──
  doc.setTextColor(30, 30, 30)
  const boxWidth = (pageWidth - margin * 2 - 8) / 3
  const boxY = 42
  const summaryItems = [
    { label: 'Total income', value: pdfFmt(totalIncome, currency), r: 34, g: 197, b: 94 },
    { label: 'Total expenses', value: pdfFmt(totalExpenses, currency), r: 239, g: 68, b: 68 },
    { label: 'Net change', value: pdfFmt(netChange, currency), r: netChange >= 0 ? 34 : 239, g: netChange >= 0 ? 197 : 68, b: netChange >= 0 ? 94 : 68 },
  ]
  summaryItems.forEach((item, i) => {
    const x = margin + i * (boxWidth + 4)
    doc.setDrawColor(220, 220, 220)
    doc.setFillColor(248, 248, 248)
    doc.roundedRect(x, boxY, boxWidth, 18, 2, 2, 'FD')
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(120, 120, 120)
    doc.text(item.label, x + 3, boxY + 6)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(item.r, item.g, item.b)
    doc.text(item.value, x + 3, boxY + 14)
  })

  let currentY = boxY + 26

  // ── Category breakdown ──
  if (categoryBreakdown.length > 0) {
    doc.setTextColor(30, 30, 30)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text('Expenses by category', margin, currentY)
    currentY += 4
    autoTable(doc, {
      startY: currentY,
      head: [['Category', 'Amount', '% of Total']],
      body: pdfCategoryRows(categoryBreakdown).map((cat) => [
        cat.name,
        pdfFmt(cat.amount, currency),
        totalExpenses > 0 ? `${((cat.amount / totalExpenses) * 100).toFixed(1)}%` : '-',
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [45, 45, 45], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      margin: { left: margin, right: margin },
    })
    currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  }

  // ── Merchant breakdown ──
  if (merchantBreakdown.length > 0) {
    if (currentY > 220) { doc.addPage(); currentY = 20 }
    doc.setTextColor(30, 30, 30)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.text('Top merchants', margin, currentY)
    currentY += 4
    autoTable(doc, {
      startY: currentY,
      head: [['Merchant', 'Amount', 'Transactions']],
      body: merchantBreakdown.slice(0, 10).map((m) => [
        m.displayName,
        pdfFmt(m.amount, currency),
        String(m.count),
      ]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [45, 45, 45], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
      margin: { left: margin, right: margin },
    })
    currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  }

  // ── Transaction table ──
  if (currentY > 210) { doc.addPage(); currentY = 20 }
  doc.setTextColor(30, 30, 30)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('Transactions', margin, currentY)
  currentY += 4
  // Same columns, in the same order, as the table on screen (the Columns control).
  const pdfCell = (column: ReportColumn, t: Transaction): string => {
    switch (column) {
      case 'date': return t.date
      case 'description': return t.description
      case 'category': return t.category?.name ?? '—'
      case 'account': return t.account?.name ?? '—'
      case 'type': return t.type.charAt(0).toUpperCase() + t.type.slice(1)
      case 'amount': return `${t.type === 'income' ? '+' : t.type === 'transfer' ? '~' : '-'} ${pdfFmt(t.amount, t.currency)}`
      case 'balance': {
        const balance = balanceMap.get(t.id)
        return balance === undefined ? '—' : pdfFmt(balance, t.account?.currency ?? t.currency)
      }
    }
  }
  const labelOf = new Map(REPORT_COLUMNS.map((c) => [c.key, c.label]))
  const columnStyles: Record<number, { halign?: 'right'; cellWidth: number | 'auto' }> = {}
  columns.forEach((column, index) => {
    if (column === 'date') columnStyles[index] = { cellWidth: 22 }
    else if (column === 'description') columnStyles[index] = { cellWidth: 'auto' }
    else if (column === 'category') columnStyles[index] = { cellWidth: 30 }
    else if (column === 'account') columnStyles[index] = { cellWidth: 32 }
    else if (column === 'type') columnStyles[index] = { cellWidth: 20 }
    else columnStyles[index] = { halign: 'right', cellWidth: 28 }
  })
  autoTable(doc, {
    startY: currentY,
    head: [columns.map((column) => labelOf.get(column) ?? column)],
    body: transactions.map((t) => columns.map((column) => pdfCell(column, t))),
    styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [45, 45, 45], textColor: 255, fontStyle: 'bold' },
    columnStyles,
    margin: { left: margin, right: margin },
  })

  doc.save(`ledger-report_${filenameLabel}.pdf`)
}

// ─── main page ────────────────────────────────────────────────────────────────

export default function ReportsPage() {
  const notify = useNotify()
  const { profile } = useAuth()
  const deficitBehaviour = useDeficitBehaviour()
  const currency = profile?.default_currency ?? 'USD'
  const { table: rateTable } = useExchangeRates()
  const convertToDefault = useMemo(() => converterTo(rateTable, currency), [rateTable, currency])

  const { transactions, loading: txLoading, error: txError, refetch: refetchTransactions } = useTransactions()
  const { accounts, loading: accLoading, error: accError, refetch: refetchAccounts } = useAccounts()
  const { categories } = useCategories()

  const loading = txLoading || accLoading
  const loadFailed = !!(txError || accError)
  const retryFailedSources = () => {
    if (txError) void refetchTransactions()
    if (accError) void refetchAccounts()
  }

  const { startDay, selectedMonth, setSelectedMonth } = useCycle()
  const overspending = useOverspendingReport({ startDay, month: selectedMonth, deficitBehaviour })
  // The view and a custom range live in the URL (?view=&from=&to=), so the header can hide the cycle stepper.
  const [searchParams, setSearchParams] = useSearchParams()
  const { search } = useLocation()
  const tab = resolveReportTab(searchParams.get('view'))
  const customRange = parseCustomRange(search)
  const customStart = customRange?.start
  const customEnd = customRange?.end
  const isCustomRange = !!customRange
  const setCustomRange = (range: { start: string; end: string } | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (range) {
        next.set('from', range.start)
        next.set('to', range.end)
      } else {
        next.delete('from')
        next.delete('to')
      }
      return next
    }, { replace: true })
  }
  const cycleRange = useMemo(() => getReportRange(selectedMonth, startDay), [selectedMonth, startDay])
  const { start, end, label: rangeLabel, filenameLabel } = useMemo(
    () => (customStart && customEnd ? getCustomReportRange(customStart, customEnd) : cycleRange),
    [customStart, customEnd, cycleRange],
  )

  // Filtered transactions
  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (start && t.date < start) return false
      if (end && t.date > end) return false
      return true
    })
  }, [transactions, start, end])

  // Rows dated after today are scheduled: listed, but not in the totals until their date (LED-238).
  const today = getLocalDateString()
  const countedTo = countedEnd(end, today)
  const counted = useMemo(() => filtered.filter((t) => countsYet(t.date, today)), [filtered, today])

  const goToPreviousPeriod = () => {
    if (isCustomRange) setCustomRange(previousRangeOf({ start, end }))
    else setSelectedMonth(previousCycleKey(selectedMonth))
  }

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  )

  const allTransactionsSorted = useMemo(
    () => [...transactions].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)),
    [transactions]
  )

  // Summary stats
  const { income: totalIncome, expenses: totalExpenses, net: netChange, excludedCurrencies: summaryExcludedCurrencies } = useMemo(
    () => summarizeRange(transactions, start, countedTo, currency, rateTable),
    [transactions, start, countedTo, currency, rateTable]
  )
  const scheduledTotals = useMemo(
    () => summarizeRange(scheduledIn(transactions, start, end, today), start, end, currency, rateTable),
    [transactions, start, end, today, currency, rateTable]
  )

  // Same figures for the previous cycle, so each stat card has a reference point. While this
  // cycle is open, only its first N days are set against the first N of the last one (LED-237).
  // A custom range is set against the same number of days just before it.
  const previousWindows = useMemo(() => {
    const previous = isCustomRange ? previousRangeOf({ start, end }) : getReportRange(previousCycleKey(selectedMonth), startDay)
    return likeForLikeWindows({ start, end }, { start: previous.start, end: previous.end }, today)
  }, [isCustomRange, selectedMonth, startDay, start, end, today])
  const against = comparisonAgainst(isCustomRange ? null : previousCycleKey(selectedMonth), previousWindows)
  const previousTotals = useMemo(
    () => summarizeRange(transactions, previousWindows.previous.start, previousWindows.previous.end, currency, rateTable),
    [transactions, previousWindows, currency, rateTable]
  )
  // Hidden when a read failed, since partial data would produce a false comparison.
  const compare = (current: number, previous: number) =>
    loadFailed ? null : formatComparison(compareToPrevious(current, previous), against)

  const icons = useMemo(() => new Map(categories.map((category) => [category.id, category.icon])), [categories])

  // Category breakdown (expenses only)
  const { rows: categoryBreakdown, excludedCurrencies: categoryExcludedCurrencies } = useMemo(
    () => buildCategoryBreakdown(counted, categoryById, currency, rateTable),
    [counted, categoryById, currency, rateTable]
  )

  // Over budget stat card: the report's total in the display currency, against last cycle.
  const overspendingReady = overspending.state === 'ready' || overspending.state === 'stale-error'
  // The same converted total the Overspending card prints (LED-185), so the two cannot disagree.
  const overNow = overspending.converted.over
  const overPrevious = overspending.previousConverted.over
  const overBudgets = overspending.result.rows.length
  // A budget read that failed says so; it is never shown as nothing over budget.
  const overFigure = overspending.state === 'error'
    ? { value: '–', note: "Couldn't load your budgets" }
    : overspending.state === 'empty'
      ? { value: 'None', note: 'No budgets set' }
      : overBudgets === 0
        ? { value: 'None', note: compareOver() }
        : { value: formatCurrency(overNow, currency), note: `${overBudgets} ${overBudgets === 1 ? 'budget' : 'budgets'}`, money: true }
  function compareOver() {
    if (overPrevious <= 0) return null
    return `${formatCurrency(overPrevious, currency)} over ${against}`
  }

  const handleExport = () => {
    downloadCsv(buildReportCsv(sortedTransactions, exportColumns(visibleColumns), txBalanceMap), `ledger-report_${filenameLabel}.csv`)
  }

  const handleExportPdf = () => {
    const { dateFormat } = DEFAULT_DISPLAY_FORMAT
    const period = isCustomRange ? getCustomReportRange(start, end, dateFormat) : getReportRange(selectedMonth, startDay, dateFormat)
    void exportToPdf(
      sortedTransactions,
      totalIncome,
      totalExpenses,
      netChange,
      currency,
      period.label,
      categoryBreakdown,
      merchantBreakdown,
      filenameLabel,
      exportColumns(visibleColumns),
      txBalanceMap,
    ).catch(() => notify({
      severity: 'failure',
      title: "Couldn't create the PDF",
      // The browser keeps a failed import until the page reloads, so the action reloads.
      body: navigator.onLine
        ? 'Reload the page and try again.'
        : "The PDF export downloads the first time it's used. Connect to the internet, then reload the page.",
      action: { label: 'Reload', run: () => window.location.reload() },
    }))
  }

  // The first entry, so months before it are not drawn as months of nothing (LED-371).
  const firstDate = allTransactionsSorted.at(-1)?.date ?? null
  const lookbackData = (buckets: LookbackBucket[]) => {
    const excluded = new Set<string>()
    const rows = buckets.map((bucket) => {
      const { income, expenses, excludedCurrencies } = summarizeRange(transactions, bucket.start, countedEnd(bucket.end, today), currency, rateTable)
      for (const code of excludedCurrencies) excluded.add(code)
      return { ...bucket, income: Math.round(income * 100) / 100, expenses: Math.round(expenses * 100) / 100 }
    })
    return { rows, excludedCurrencies: [...excluded].sort() }
  }

  // ── Income and expenses (own lookback, independent of the cycle) ──
  const [lookback, setLookback] = useState<Lookback>(DEFAULT_LOOKBACK)
  const trend = lookbackData(sinceFirstEntry(getLookbackBuckets(lookback, new Date()), firstDate).buckets)
  // The month so far is named by its days, so it is not read as a whole one.
  const months = lookbackData(sinceFirstEntry(getLookbackBuckets('12m', new Date()), firstDate).buckets).rows.map((row, index, all) => ({
    ...row,
    label: index === all.length - 1 ? formatDateRange(row.start, row.end) : row.label,
  }))

  // ── Net worth at the end of each of the last 13 months, back to the month before the first entry ──
  const { netWorthData, netWorthExcludedCurrencies, netWorthTrimmed } = useMemo(() => {
    const now = new Date()
    const boundaries: { date: string; label: string }[] = []
    for (let i = 12; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const monthEnd = i === 0 ? now : new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0)
      const label = monthStart.toLocaleDateString('en-US', monthStart.getFullYear() !== now.getFullYear() ? { month: 'short', year: '2-digit' } : { month: 'short' })
      boundaries.push({ date: localDateStr(monthEnd), label })
    }
    let netWorth = summarizeBalances(accounts, currency, convertToDefault).netWorth
    let txIdx = 0
    const excluded = new Set<string>()
    const data: { label: string; netWorth: number }[] = []
    for (const boundary of boundaries.toReversed()) {
      while (txIdx < allTransactionsSorted.length && allTransactionsSorted[txIdx].date > boundary.date) {
        const tx = allTransactionsSorted[txIdx]
        const effect = convertedNetWorthEffect(tx, currency, rateTable)
        if (effect === null) excluded.add(tx.currency)
        else netWorth -= effect
        txIdx++
      }
      data.unshift({ label: boundary.label, netWorth: Math.round(netWorth * 100) / 100 })
      // Everything recorded is unwound: this is where the accounts started, and earlier months would repeat it.
      if (firstDate !== null && txIdx >= allTransactionsSorted.length) break
    }
    return { netWorthData: data, netWorthExcludedCurrencies: [...excluded].sort(), netWorthTrimmed: data.length < boundaries.length }
  }, [accounts, allTransactionsSorted, convertToDefault, currency, rateTable, firstDate])

  const { rows: merchantBreakdown, excludedCurrencies: merchantExcludedCurrencies } = useMemo(
    () => buildMerchantBreakdown(counted, currency, rateTable),
    [counted, currency, rateTable]
  )

  // The table's columns: all but Type when there is room, session-only.
  const wide = useMediaQuery('(min-width: 768px)')
  const [visibleColumns, setVisibleColumns] = useState(() => defaultColumns(wide))

  // Sorted transactions for table (newest first)
  const sortedTransactions = [...filtered].sort(
    (a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)
  )

  // Running balance per account, unwound from each account's live balance (src/lib/runningBalance.ts).
  const txBalanceMap = buildRunningBalanceMap(accounts, transactions)

  const thisCycle = !isCustomRange && selectedMonth === getCurrentCycleMonthKey(startDay)
  const scheduled = [
    scheduledTotals.income > 0 && `${formatCurrency(scheduledTotals.income, currency)} in`,
    scheduledTotals.expenses > 0 && `${formatCurrency(scheduledTotals.expenses, currency)} out`,
  ].filter(Boolean).join(' and ')
  const netNote = [
    totalIncome === 0 && totalExpenses === 0
      ? 'Nothing recorded in these dates'
      : netChange < 0 ? 'Spending passed income' : totalIncome > 0 ? `${Math.round((netChange / totalIncome) * 100)}% of income kept` : null,
    scheduled && `${scheduled} still scheduled`,
  ].filter(Boolean).join(', ')
  const dates = <ReportDates custom={customRange} cycleRange={cycleRange} label={rangeLabel} iconOnly={!wide} onChange={setCustomRange} />
  const exportItems = (
    <DropdownMenuContent align="end" className="w-36">
      <DropdownMenuItem onClick={handleExport}>CSV</DropdownMenuItem>
      <DropdownMenuItem onClick={handleExportPdf}>PDF</DropdownMenuItem>
    </DropdownMenuContent>
  )
  const nothingToExport = loading || filtered.length === 0

  return (
    <div className="page-shell space-y-4 py-4 md:space-y-5 md:pt-0 md:pb-8">
      <ReportTabs value={tab} />
      <PageActions desktopOnly>
        {dates}
        <DropdownMenu>
          <DropdownMenuTrigger disabled={nothingToExport} render={<Button variant="outline" />}><Download /><span className="max-lg:sr-only">Export</span><ChevronDown /></DropdownMenuTrigger>
          {exportItems}
        </DropdownMenu>
      </PageActions>
      <PhoneActions>
        {dates}
        <DropdownMenu>
          <DropdownMenuTrigger disabled={nothingToExport} render={<Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label="Export" />}><Download /></DropdownMenuTrigger>
          {exportItems}
        </DropdownMenu>
      </PhoneActions>
      {isCustomRange && <p className="text-center text-meta text-ink-2 md:hidden">{rangeLabel}</p>}
      {loadFailed && !loading && (
        <InlineLoadError message="Some of your data didn't load, so these reports may be incomplete." onRetry={retryFailedSources} />
      )}

      {tab === 'overview' ? (
        <>
          {!isCustomRange && (overspending.state === 'error' || overspending.state === 'stale-error') && (
            <InlineLoadError
              message={overspending.state === 'error' ? "Couldn't load your budgets, so overspending can't be shown." : "Couldn't refresh overspending; this may be out of date."}
              onRetry={() => void overspending.refetch()}
            />
          )}
          <ReportSummaryCard
            net={{ label: thisCycle ? 'Net this cycle' : 'Net', value: formatCurrency(netChange, currency), note: netNote, loading }}
            figures={[
              { label: 'Income', value: formatCurrency(totalIncome, currency), note: compare(totalIncome, previousTotals.income), className: totalIncome > 0 ? 'text-income' : undefined, loading },
              { label: 'Expenses', value: formatCurrency(totalExpenses, currency), note: compare(totalExpenses, previousTotals.expenses), loading },
              // Budgets run by cycle, so overspending has no meaning for an arbitrary range.
              ...(isCustomRange ? [] : [{ label: 'Over budget', value: overFigure.value, note: overFigure.note, plain: !overFigure.money, className: overFigure.money ? 'text-expense' : undefined, loading: overspending.state === 'loading' }]),
            ]}
            notice={!loading && <UnratedCurrencyNotice currencies={[...new Set([...summaryExcludedCurrencies, ...scheduledTotals.excludedCurrencies])].sort()} subject="income and expenses" />}
          />
          {!isCustomRange && overspendingReady && overBudgets > 0 && <OverspendingCard categories={categories} month={selectedMonth} report={overspending} />}
          <NetByMonthCard className="md:hidden" rows={months} loading={loading} currency={currency} />
          <div className="grid gap-4 md:gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <IncomeExpenseCard
              className="max-md:hidden"
              data={trend.rows}
              note={lookbackNote(lookback, firstDate, new Date())}
              lookback={lookback}
              onLookbackChange={setLookback}
              loading={loading}
              currency={currency}
              excludedCurrencies={trend.excludedCurrencies}
            />
            <CategoryBarsCard rows={categoryBreakdown} icons={icons} loading={loading} currency={currency} excludedCurrencies={categoryExcludedCurrencies} />
          </div>
          <ReportTable
            transactions={sortedTransactions}
            balances={txBalanceMap}
            columns={visibleColumns}
            onColumnsChange={setVisibleColumns}
            loading={loading}
            today={today}
            emptyTitle={transactions.length === 0 ? 'Nothing recorded yet' : `No transactions in ${rangeLabel}`}
            onPreviousPeriod={transactions.length === 0 ? undefined : goToPreviousPeriod}
          />
        </>
      ) : (
        <>
          <NetWorthCard
            data={netWorthData}
            note={netWorthTrimmed && firstDate ? firstEntryNote(firstDate, new Date()) : 'At the end of each month'}
            loading={loading}
            currency={currency}
            excludedCurrencies={netWorthExcludedCurrencies}
          />
          <div className="grid items-start gap-4 md:gap-5 xl:grid-cols-2">
            <NetByMonthCard rows={months} loading={loading} currency={currency} />
            <MerchantCard rows={merchantBreakdown} dates={formatDateRange(start, countedTo < start ? end : countedTo)} loading={loading} currency={currency} excludedCurrencies={merchantExcludedCurrencies} />
          </div>
        </>
      )}
    </div>
  )
}
