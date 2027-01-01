import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { buildTransactionSchema } from '../src/components/transactions/transactionFormSchema.ts'
import { orderAccountsForPicker, pickOfflineDefaultAccount, pickerGroupOrder } from '../src/lib/accountDefault.ts'
import { buildAccountsOverview, cardAmountDue, loanProgress } from '../src/lib/accountsOverview.ts'
import { UNREADABLE_AMOUNT, readAmount, showAmount, unreadableAmountMessage } from '../src/lib/amountText.ts'
import { getBudgetCycleRange } from '../src/lib/budgetCycle.ts'
import { budgetFigures } from '../src/lib/budgetFigures.ts'
import { budgetForEntry, budgetLeft, entryBudgetImpact } from '../src/lib/budgetImpact.ts'
import { nextRollover } from '../src/lib/budgetRollover.ts'
import { sumBudgetSpend } from '../src/lib/budgetSpend.ts'
import { cycleDaysLeft, cycleMark, sortByUsage } from '../src/lib/budgetSummary.ts'
import { budgetAlert, budgetMeterTone, budgetUsage } from '../src/lib/budgetUsage.ts'
import {
  defaultPaymentSource, getCardPaymentPresets, getCardPaymentSummary, isAutoCardPaymentDescription, resolveInitialCardId,
} from '../src/lib/cardPayment.ts'
import { dueCardReminders, pruneCutoff, reminderCards } from '../src/lib/cardReminders.ts'
import { forecastCycle, projectionNote } from '../src/lib/cashFlowForecast.ts'
import { buildCategoryBreakdown, groupExpensesByCategory, topCategories } from '../src/lib/categoryBreakdown.ts'
import { CATEGORY_GLYPHS, EMOJI_BLOCKS, categoryGlyph, glyphEmoji } from '../src/lib/categoryGlyph.ts'
import { findNameClash } from '../src/lib/categoryNames.ts'
import { DEFAULT_CATEGORY_ICON, categorySchema, categoryTypesFor } from '../src/lib/categorySchema.ts'
import { abbreviateTick } from '../src/lib/chartTicks.ts'
import { buildComingUp } from '../src/lib/comingUp.ts'
import { sumConverted } from '../src/lib/convertedTotals.ts'
import { countedEnd, countsYet } from '../src/lib/countsYet.ts'
import { getCreditCardAvailableCredit, getCreditUtilizationPct, nextDayOfMonthDate, paymentIsNear } from '../src/lib/creditCards.ts'
import { getCurrentCycleMonthKey, monthCycleRange } from '../src/lib/cycleRange.ts'
import { buildCycleSpending, comingUpDue, cyclePaydays, paydaysInCycle, spendingComparison } from '../src/lib/cycleSpending.ts'
import { averageSpending, cycleTotals, recentCycles } from '../src/lib/cycleTotals.ts'
import { dashboardComparisons, netWorthChangeLabel } from '../src/lib/dashboardComparison.ts'
import { hiddenToWidgets, normalizeOrder } from '../src/lib/dashboardLayout.ts'
import { distinctDescriptions, matchingDescriptions } from '../src/lib/descriptionSuggestions.ts'
import { displayFormat, setDisplayFormat } from '../src/lib/displayFormat.ts'
import { canChangeSavedKind, resolveEditTarget } from '../src/lib/editTarget.ts'
import { formatDateRange, formatEntryDate } from '../src/lib/entryDate.ts'
import { scrubMessage } from '../src/lib/errorReport.ts'
import {
  amountInCurrency,
  converterTo,
  feedUrl,
  neededCurrencies,
  parseFeed,
  parseRateRow,
  ratesAsOfLabel,
  rebaseOverrides,
  refreshDue,
} from '../src/lib/exchangeRates.ts'
import { filteredEmptyMessage } from '../src/lib/filteredEmpty.ts'
import { formatFlow, formatNet } from '../src/lib/formatNet.ts'
import { searchMatcher } from '../src/lib/globalSearch.ts'
import { resolveLoadState } from '../src/lib/loadState.ts'
import { kindMenuItems } from '../src/lib/kindMenu.ts'
import { buildUpcomingLoanBills, enrichLoanPurchase, getLoanDeadlines, getPurchaseInstallments, payNowDate, roundMoney } from '../src/lib/loanInstallments.ts'
import {
  constantPayment,
  debtFreeMonth,
  describePayments,
  fillMonths,
  matchPurchases,
  monthlyRateLabel,
  monthlyTotals,
  paidInstallments,
  purchaseEndDate,
  repaidShare,
  sortPurchases,
  splitPurchases,
} from '../src/lib/loanOverview.ts'
import { getItemizationGap, labelAllocationInstallments, labelPaymentSplits, splitPurchaseProgress } from '../src/lib/loanSummary.ts'
import { hasLoanPickerStep, nextDeadlineInCycle, resolveInitialLoanId, sortLoanChoices } from '../src/lib/loanPicker.ts'
import { exceedsOutstanding, getRepaymentPresets, previewLoanAllocation, summariseRepayment } from '../src/lib/loanRepayment.ts'
import { formatOverdue } from '../src/lib/loans.ts'
import { formatCurrency, formatNumber, parseTypedNumber, round2, withCurrencySymbol } from '../src/lib/money.ts'
import { buildMonthNets, monthKeyOf, monthName } from '../src/lib/monthJump.ts'
import {
  compareToPrevious,
  comparisonAgainst,
  convertedNetWorthEffect,
  formatComparison,
  likeForLikeWindows,
  previousCycleKey,
  summarizeRange,
} from '../src/lib/periodCompare.ts'
import { parsePreferences } from '../src/lib/preferences.ts'
import { itemNote, itemTitle } from '../src/lib/queueItemTitle.ts'
import {
  applyKeepMine,
  canKeepMine,
  describeConflict,
  editQueuedInsert,
  holdsChange,
  isDuplicateRowId,
  removeFlagged,
  retryFailed,
} from '../src/lib/queueState.ts'
import { parseQuickLogAmount, resolveQuickLog, transactionNeedsReview } from '../src/lib/quickLog.ts'
import { resolveQuickLogReceipt } from '../src/lib/quickLogReceipt.ts'
import { matchRule } from '../src/lib/ruleOrder.ts'
import { offlineNoCopyMessage, offlineUnavailable } from '../src/lib/readState.ts'
import { activeRecurringRows, computeNextDueDate, dueRecurringPosts } from '../src/lib/recurringTransactions.ts'
import { balanceEffects, buildRunningBalanceMap } from '../src/lib/runningBalance.ts'
import { describeFilter, parseFilter } from '../src/lib/savedFilters.ts'
import { afterScheduledLabel, scheduledByAccount, scheduledNetWorth } from '../src/lib/scheduledBalances.ts'
import { spendingAlerts } from '../src/lib/spendingAlerts.ts'
import { buildSplitRpcLines, resolveSplit } from '../src/lib/splitState.ts'
import { DEFAULT_ACCENT, SWATCHES } from '../src/lib/swatches.ts'
import { parseStoredTheme, resolveTheme } from '../src/lib/themePreference.ts'
import { normalizeTemplateName, parseTemplateFields, serializeTemplateFields } from '../src/lib/transactionTemplates.ts'
import { amountDisplay, dayLabel, groupByDay, netByCurrency, sortByAmount } from '../src/lib/transactionWindow.ts'
import { applyKindChange } from '../src/lib/transactionKindChange.ts'
import { destinationAmountFor, needsAmountReceived, paySourceAmounts, paymentCredit, transferCredit } from '../src/lib/transferCredit.ts'
import { restoreTransactionInput } from '../src/lib/undoRestore.ts'
import { utilizationMeterTone } from '../src/lib/utilizationTone.ts'
import { ACCOUNT_TYPE_LABELS, CURRENCIES } from '../src/types/index.ts'
import { NOW } from './helpers/fakeQueueStore.mjs'
import { agedItem, itemOf, plainItem, runQueueScenario } from './helpers/queueScenario.mjs'

// The rules the Android app has too. Its repository, ledger-android, keeps a copy of shared/examples and runs
// its Kotlin version of each rule against it, so a rule changed in one app alone fails that app's tests.
const folder = new URL('../shared/examples/', import.meta.url)
const examples = Object.fromEntries(readdirSync(folder).flatMap((file) =>
  Object.entries(JSON.parse(readFileSync(new URL(file, folder), 'utf8')))
    .map(([rule, cases]) => [`${file.replace('.json', '')}.${rule}`, cases])))

// Material's color package leaves ".js" off its own imports. Vite adds it, Node doesn't.
registerHooks({
  resolve: (name, context, next) =>
    next(context.parentURL?.includes('/material-color-utilities/') && !name.endsWith('.js') ? `${name}.js` : name, context),
})
const { accentColors } = await import('../src/lib/accentColors.ts')

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
/** A color as index.css sets it for one theme. */
function cssColor(theme, name) {
  const start = css.indexOf(theme === 'dark' ? '.dark {' : ':root {')
  return css.slice(start, css.indexOf('}', start)).match(new RegExp(`--${name}: *(#[0-9A-Fa-f]{6});`))[1].toLowerCase()
}

/** The app passes the current time, which is hardly ever midnight. */
const atNoon = (date) => new Date(`${date}T12:00`)

/** A sum of converted amounts is only rounded to cents when it is shown. */
const cents = (amount) => (amount === null ? null : roundMoney(amount))

/** A date as the examples write it. */
const day = (date) => (date === null ? null : [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-'))

/** Midnight, which is what a day is where the web keeps it as a Date. */
const atMidnight = (date) => new Date(`${date}T00:00:00`)

/** Whether a month is that of the cycle which today is in. */
const isCurrent = ({ month, startDay, today }) => month === getCurrentCycleMonthKey(startDay, atNoon(today))

/** What a purchase is called in the examples is also its id. */
const purchasesOf = (purchases) => purchases.map((purchase) => ({ ...purchase, id: purchase.name }))

/** The same, added one after the other, which decides between two that are first due on the same day. */
const inOrder = (purchases) => purchasesOf(purchases).map((purchase, index) => ({ ...purchase, created_at: `2026-01-01T00:00:0${index}Z` }))

/** The same, with what their payments leave of them, as the loan's page has them. */
const paidDown = (purchases, payments) => purchasesOf(purchases).map((purchase) => enrichLoanPurchase(purchase, payments))

const names = (list) => list.map(({ name }) => name)

/** What an account or a transfer's destination is called in the examples is also its id. */
const accountTypes = (accounts) => new Map(accounts.map((account) => [account.id, account.type]))

/** The transaction form before anything is filled in. */
const EMPTY_FORM = {
  type: 'expense', account_id: '', to_account_id: null, category_id: null, subcategory_id: null, amount: 0, currency: 'PHP', description: '',
  notes: null, date: '2026-09-28', transfer_fee: null, recurrence_interval: null, recurrence_end_date: null,
}

const RULES = {
  // Every accent Settings offers, in its order: the phone writes out their colors, so a new one has to reach it.
  'accentColors.everyAccent': ({ theme }) => [DEFAULT_ACCENT, ...SWATCHES].map((accent) => {
    // The default accent's colors are the ones in index.css.
    const { primary, onPrimary, container, onContainer } = accent !== DEFAULT_ACCENT ? accentColors(accent, theme) : {
      primary: cssColor(theme, 'primary'),
      onPrimary: cssColor(theme, 'primary-foreground'),
      container: cssColor(theme, 'accent'),
      onContainer: cssColor(theme, 'accent-foreground'),
    }
    return { accent, primary, onPrimary, container, onContainer }
  }),
  // Every type of account, in its order: the phone writes out their names, so a new one has to reach it.
  'accountDefault.everyAccountType': () => Object.entries(ACCOUNT_TYPE_LABELS).map(([type, label]) => ({ type, label })),
  'accountDefault.orderAccountsForPicker': ({ accounts, groupOrder }) => names(orderAccountsForPicker(accounts, groupOrder)),
  'accountDefault.pickOfflineDefaultAccount': ({ accounts, groupOrder }) => pickOfflineDefaultAccount(accounts, groupOrder)?.name ?? null,
  'accountDefault.pickerGroupOrder': ({ preferred }) => pickerGroupOrder(preferred, Object.keys(ACCOUNT_TYPE_LABELS)),
  'accountsOverview.buildAccountsOverview': ({ accounts, purchases, payments, baseCurrency, rates, today }) => {
    const { assets, liabilities, totals, convertedCurrencies, excludedCurrencies } = buildAccountsOverview(
      accounts.map((account) => ({ ...account, id: account.name })), baseCurrency,
      { purchases: purchasesOf(purchases), allocations: payments }, atNoon(today),
      converterTo(parseRateRow(rates), baseCurrency),
    )
    return {
      assets: assets.map(({ account, balance, converted, excluded }) => ({ name: account.name, amount: balance, converted, excluded })),
      liabilities: liabilities.map(({ account, owed, convertedOwed, excluded, utilizationPct, loanProgress, nextPayment }) => ({
        name: account.name,
        amount: owed,
        converted: convertedOwed,
        excluded,
        usedPct: utilizationPct === null ? null : Math.round(utilizationPct),
        installments: loanProgress && [loanProgress.paidInstallments, loanProgress.totalInstallments],
        nextPayment,
      })),
      totals,
      convertedCurrencies,
      excludedCurrencies,
    }
  },
  'accountsOverview.cardAmountDue': ({ card }) => cardAmountDue(card),
  'accountsOverview.loanProgress': ({ purchases, payments }) => {
    const { paidInstallments, totalInstallments, pct } = loanProgress(purchasesOf(purchases), payments)
    return { paidInstallments, totalInstallments, pct: cents(pct), share: repaidShare(pct) }
  },
  'amountText.readAmount': ({ typed }) => {
    const read = readAmount(typed)
    return read === UNREADABLE_AMOUNT ? 'unreadable' : read
  },
  'amountText.showAmount': ({ amount }) => showAmount(amount),
  'amountText.unreadableAmountMessage': () => unreadableAmountMessage(),
  'budgetCycle.getBudgetCycleRange': ({ period, month, startDay, today }) => getBudgetCycleRange(period, month, startDay, atNoon(today)),
  'budgetFigures.budgetFigures': ({ budget, entries, rates, ...cycle }) => {
    // The app reads the expenses alone.
    const expenses = entries.filter((entry) => entry.type === 'expense')
    const figures = budgetFigures(budget, expenses, { ...cycle, rates: parseRateRow(rates) })
    return {
      spent: cents(figures.spent),
      scheduled: cents(figures.scheduled),
      unrated: figures.unrated_currencies,
      carriedIn: cents(figures.rollover_amount),
      limit: cents(figures.effective_amount),
      history: figures.history.map((cycle) => ({ start: cycle.period_start, spent: cents(cycle.spent_amount), carriedIn: cents(cycle.rollover_in) })),
    }
  },
  'budgetImpact.budgetForEntry': ({ budgets, entry }) => budgetForEntry(budgets, entry)?.id ?? null,
  'budgetImpact.budgetLeft': (budget) => budgetLeft(budget),
  'budgetImpact.entryBudgetImpact': ({ entry, budget, range, rates }) => {
    const impact = entryBudgetImpact(entry, budget, range, parseRateRow(rates))
    return impact && { entry: cents(impact.entry), spent: cents(impact.spent), allowance: impact.allowance }
  },
  'budgetRollover.nextRollover': ({ carriedIn, left, amount, behaviour }) => cents(nextRollover(carriedIn, left, amount, behaviour)),
  'budgetSpend.sumBudgetSpend': ({ budget, entries, start, end, rates }) => {
    const { spent, unrated } = sumBudgetSpend(entries, budget, start, end, parseRateRow(rates))
    return { spent: cents(spent), unrated }
  },
  'budgetSummary.sortByUsage': ({ budgets }) => names(sortByUsage(budgets)),
  'budgetSummary.cycleDaysLeft': ({ start, end, today }) => cycleDaysLeft(start, end, today),
  'budgetSummary.cycleMark': ({ start, end, today }) => cents(cycleMark(start, end, today)),
  'budgetUsage.budgetUsage': ({ spent, limit }) => {
    const { usedPct, barPct, over } = budgetUsage(spent, limit)
    return { usedPct, barPct: cents(barPct), over, tone: budgetMeterTone(barPct, over) }
  },
  'budgetUsage.budgetAlert': ({ spent, limit }) => budgetAlert(spent, limit),
  'cardPayment.defaultPaymentSource': ({ accounts, target }) => {
    const known = accounts.map((account) => ({ ...account, id: account.name }))
    return defaultPaymentSource(known, known.find(({ name }) => name === target))
  },
  'cardPayment.getCardPaymentPresets': ({ card }) => getCardPaymentPresets(card),
  'cardPayment.getCardPaymentSummary': ({ card, amount }) => {
    const { utilisationBefore, utilisationAfter, ...summary } = getCardPaymentSummary(card.balance, card.credit_limit, amount)
    return { ...summary, usedBefore: cents(utilisationBefore), usedAfter: cents(utilisationAfter) }
  },
  'cardPayment.isAutoCardPaymentDescription': ({ description, previousCard }) => isAutoCardPaymentDescription(description, previousCard),
  'cardPayment.resolveInitialCardId': ({ cards, openedFrom }) =>
    resolveInitialCardId(cards.map((card) => ({ ...card, id: card.name })), openedFrom),
  // The phone's say no amount, because its lock screen shows them. `cardReminders.test.mjs` has the web's.
  'cardReminders.dueCardReminders': ({ accounts, today }) =>
    dueCardReminders(reminderCards(accounts, atNoon(today)), today)
      .map(({ key, title, body }) => ({ key, title, body: body.replace(/ Remaining: .*/, '') })),
  'cardReminders.pruneCutoff': ({ today }) => pruneCutoff(today),
  'cashFlowForecast.forecastCycle': ({ entries, start, end, today, balance, currency, rates }) => {
    const forecast = forecastCycle(entries, { start, end }, today, balance, currency, parseRateRow(rates))
    return {
      income: cents(forecast.projectedIncome),
      expenses: cents(forecast.projectedExpenses),
      balance: cents(forecast.projectedBalance),
      items: forecast.forecastItems.map(({ tx, occurrences, total, converted }) => ({
        description: tx.description, occurrences, total: cents(total), converted: cents(converted),
      })),
      excludedCurrencies: forecast.excludedCurrencies,
      note: projectionNote(forecast, currency),
    }
  },
  'categoryBreakdown.buildCategoryBreakdown': ({ entries, categories, currency, rates }) => {
    const { rows, excludedCurrencies } = buildCategoryBreakdown(entries, new Map(Object.entries(categories)), currency, parseRateRow(rates))
    return { rows: rows.map(({ name, amount }) => ({ name, amount: cents(amount) })), excludedCurrencies }
  },
  'categoryBreakdown.groupExpensesByCategory': ({ entries, categories, start, end, currency, rates }) => {
    const { rows, excludedCurrencies } = groupExpensesByCategory(entries, categories, start, end, Infinity, currency, parseRateRow(rates))
    return { rows: rows.map(({ name, amount }) => ({ name, amount: cents(amount) })), excludedCurrencies }
  },
  'categoryBreakdown.topCategories': ({ amounts }) => {
    const { top, other } = topCategories(amounts.map((amount) => ({ amount })))
    return { top: top.map(({ amount }) => amount), other }
  },
  'categoryGlyph.categoryGlyph': ({ icon }) => categoryGlyph(icon),
  // Every icon with its emoji, and every block of emoji: the phone writes them out, so a new one has to reach it.
  'categoryGlyph.everyGlyph': () => CATEGORY_GLYPHS.map(({ id, label, emoji }) => ({ id, label, emoji })),
  'categoryGlyph.everyBlock': () => EMOJI_BLOCKS.map(([from, to, id]) => ({ from: String.fromCodePoint(from), to: String.fromCodePoint(to), id })),
  'categoryGlyph.glyphEmoji': ({ id }) => glyphEmoji(id),
  'categoryNames.findNameClash': ({ name, siblings }) => findNameClash(name, siblings)?.id ?? null,
  'categorySchema.categoryTypesFor': ({ entryType }) => categoryTypesFor(entryType ?? undefined),
  'categorySchema.defaultIcon': () => DEFAULT_CATEGORY_ICON,
  // The name that is saved, or null for one that is refused.
  'categorySchema.name': ({ name }) => categorySchema.shape.name.safeParse(name).data ?? null,
  'chartTicks.abbreviateTick': ({ value }) => abbreviateTick(value),
  'comingUp.buildComingUp': ({ accounts, entries, purchases, payments, month, startDay, today, currency, rates }) =>
    buildComingUp({
      accounts,
      transactions: entries,
      loanPurchases: purchasesOf(purchases),
      loanAllocations: payments,
      cycle: monthCycleRange(month, startDay),
      today,
      baseCurrency: currency,
      table: parseRateRow(rates),
    }).map(({ type, title, amount, currency, converted, nextDue, daysUntil, payment }) => ({
      type, title, amount, currency, converted: cents(converted), date: day(nextDue), daysUntil,
      payment: payment && { kind: payment.kind, account: payment.accountId, amount: payment.amount, date: payment.date },
    })),
  'convertedTotals.sumConverted': ({ entries, currency, rates }) => {
    const { total, excludedCurrencies } = sumConverted(entries, currency, parseRateRow(rates))
    return { total: cents(total), excludedCurrencies }
  },
  'countsYet.countsYet': ({ date, today }) => countsYet(date, today),
  'countsYet.countedEnd': ({ end, today }) => countedEnd(end, today),
  'creditCards.getCreditCardAvailableCredit': ({ card }) => getCreditCardAvailableCredit(card),
  'creditCards.getCreditUtilizationPct': ({ card }) => cents(getCreditUtilizationPct(card)),
  'creditCards.nextDayOfMonthDate': (given) => day(nextDayOfMonthDate(given.day, atNoon(given.today))),
  'creditCards.paymentIsNear': ({ card, today }) => paymentIsNear(card, atNoon(today)),
  'cycleRange.getCurrentCycleMonthKey': ({ today, startDay }) => getCurrentCycleMonthKey(startDay, atNoon(today)),
  'cycleRange.monthCycleRange': ({ month, startDay }) => monthCycleRange(month, startDay),
  // The running totals as two lists, one figure for each day.
  'cycleSpending.buildCycleSpending': ({ entries, month, startDay, today, currency, rates }) => {
    const { points, ...spending } = buildCycleSpending(entries, month, startDay, today, currency, parseRateRow(rates))
    const days = (key) => points.map((point) => point[key]).filter((value) => value !== null)
    return {
      ...spending,
      total: cents(spending.total),
      previousTotal: cents(spending.previousTotal),
      dates: [days('date').at(0), days('date').at(-1)],
      previousDates: [days('previousDate').at(0), days('previousDate').at(-1)],
      current: days('current').map(cents),
      previous: days('previous').map(cents),
    }
  },
  'cycleSpending.spendingComparison': ({ entries, currency, rates, previousName, ...cycle }) => {
    const spending = buildCycleSpending(entries, cycle.month, cycle.startDay, cycle.today, currency, parseRateRow(rates))
    return spendingComparison(spending, currency, isCurrent(cycle), previousName, atNoon(cycle.today))
  },
  'cycleSpending.cyclePaydays': ({ entries, salary, month, startDay }) => cyclePaydays(entries, new Set(salary), month, startDay),
  'cycleSpending.paydaysInCycle': ({ rows, month, startDay }) => paydaysInCycle(rows, month, startDay),
  'cycleSpending.comingUpDue': ({ rows }) => comingUpDue(rows),
  'cycleTotals.cycleTotals': ({ entries, month, startDay, today, currency, rates }) => {
    const { excludedCurrencies, ...totals } = cycleTotals(entries, monthCycleRange(month, startDay), today, currency, parseRateRow(rates))
    return { ...Object.fromEntries(Object.entries(totals).map(([name, total]) => [name, cents(total)])), excludedCurrencies }
  },
  'cycleTotals.recentCycles': ({ entries, count, currency, rates, ...cycle }) => {
    const { cycles, excludedCurrencies } = recentCycles(entries, count, cycle.month, cycle.startDay, cycle.today, currency, parseRateRow(rates))
    return {
      cycles: cycles.map(({ label, income, expenses }) => ({ label, income: cents(income), expenses: cents(expenses) })),
      average: cents(averageSpending(cycles, isCurrent(cycle))),
      excludedCurrencies,
    }
  },
  'dashboardComparison.dashboardComparisons': ({ entries, month, startDay, today, currency, rates }) => {
    const { income, expenses, netWorthChange } = dashboardComparisons(entries, month, startDay, today, currency, parseRateRow(rates))
    return { income, expenses, netWorthChange: cents(netWorthChange) }
  },
  'dashboardComparison.netWorthChangeLabel': ({ change, currency, when }) => netWorthChangeLabel(change, currency, when),
  // Home's cards from the top, without the hidden ones.
  'dashboardLayout.homeCards': ({ order, hidden }) => {
    const shown = hiddenToWidgets(hidden)
    return normalizeOrder(order).filter((card) => shown[card])
  },
  'descriptionSuggestions.distinctDescriptions': ({ descriptions }) => distinctDescriptions(descriptions),
  'descriptionSuggestions.matchingDescriptions': ({ descriptions, typed }) => matchingDescriptions(descriptions, typed),
  'displayFormat.displayFormat': ({ stored }) => {
    setDisplayFormat(parsePreferences(stored))
    return displayFormat()
  },
  'editTarget.canChangeSavedKind': ({ target }) => canChangeSavedKind(target),
  'editTarget.resolveEditTarget': ({ targetId, accounts }) => resolveEditTarget(targetId, accounts),
  'entryDate.formatEntryDate': ({ date, today, withYear }) => formatEntryDate(date, { today: atNoon(today), withYear }),
  'entryDate.formatDateRange': ({ start, end, today }) => formatDateRange(start, end, atNoon(today)),
  'errorReport.scrubMessage': ({ message }) => scrubMessage(message),
  'exchangeRates.amountInCurrency': ({ to, rates, ...entry }) => cents(amountInCurrency(entry, to, parseRateRow(rates))),
  // In whole cents, as a converted balance is shown and added up.
  'exchangeRates.converterTo': ({ amount, from, to, rates }) => {
    const converted = converterTo(parseRateRow(rates), to)(amount, from)
    return converted === null ? null : roundMoney(converted)
  },
  'exchangeRates.feedUrl': ({ base, quotes }) => feedUrl(base, quotes),
  'exchangeRates.neededCurrencies': ({ currencies, base }) => neededCurrencies(currencies, base),
  'exchangeRates.parseFeed': ({ answer, base }) => parseFeed(answer, base),
  'exchangeRates.ratesAsOfLabel': ({ asOf }) => ratesAsOfLabel({ asOf }),
  // To 12 digits, which is more than any rate is given with.
  'exchangeRates.rebaseOverrides': ({ rates, base }) => Object.fromEntries(
    Object.entries(rebaseOverrides(parseRateRow(rates), base)).map(([code, rate]) => [code, Number(rate.toPrecision(12))]),
  ),
  'exchangeRates.refreshDue': ({ rates, now, ...input }) => refreshDue({ ...input, table: parseRateRow(rates), now: new Date(now) }),
  'filteredEmpty.filteredEmptyMessage': ({ range, ...filter }) => filteredEmptyMessage(filter, range).description,
  'formatNet.formatFlow': ({ net }) => formatFlow(net),
  'formatNet.formatNet': ({ net }) => formatNet(net),
  'globalSearch.searchMatcher': ({ query, entries }) => entries.filter(searchMatcher(query)).map(({ id }) => id),
  // What the add menu says about the cards and loans to pay.
  'kindMenu.kindMenuItems': ({ accounts, purchases, payments, baseCurrency, today }) => {
    const known = accounts.map((account) => ({ ...account, id: account.name }))
    const { liabilities } = buildAccountsOverview(known, baseCurrency, { purchases: purchasesOf(purchases), allocations: payments }, atNoon(today))
    const next = new Map(liabilities.map((row) => [row.account.id, row.nextPayment]))
    return kindMenuItems(known, {
      baseCurrency,
      formatMoney: (amount) => formatCurrency(amount, baseCurrency),
      nextPayment: (id) => {
        const payment = next.get(id)
        return payment ? { amount: payment.amount, due: `${payment.days < 0 ? 'overdue since' : 'due'} ${formatEntryDate(payment.date, { today: atNoon(today) })}` } : null
      },
    }).filter(({ group }) => group === 'liabilities').map(({ label, description }) => ({ label, description: description ?? null }))
  },
  'loanInstallments.payNowDate': ({ dueDate, today }) => payNowDate(dueDate, atNoon(today)),
  'loanInstallments.getPurchaseInstallments': ({ purchase, payments }) => getPurchaseInstallments(...purchasesOf([purchase]), payments)
    .map(({ installmentNumber, dueDate, scheduledAmount, remainingAmount }) => ({ installmentNumber, dueDate, scheduledAmount, remainingAmount })),
  'loanInstallments.getLoanDeadlines': ({ purchases, payments }) => getLoanDeadlines(purchasesOf(purchases), payments)
    .map(({ dueDate, total, items }) => ({
      dueDate, total, items: items.map(({ purchaseName, installmentNumber, remainingAmount }) => ({ purchaseName, installmentNumber, remainingAmount })),
    })),
  'loanInstallments.buildUpcomingLoanBills': ({ accounts, purchases, payments, start, end, today }) =>
    buildUpcomingLoanBills(accounts, purchasesOf(purchases), payments, atMidnight(start), atMidnight(end), today >= start && today <= end, atMidnight(today))
      .map(({ title, amount, currency, nextDue, daysUntil }) => ({ title, amount, currency, date: day(nextDue), daysUntil })),
  'loanOverview.constantPayment': ({ months }) => constantPayment(months),
  'loanOverview.debtFreeMonth': ({ purchases, payments }) => debtFreeMonth(getLoanDeadlines(purchasesOf(purchases), payments)),
  'loanOverview.describePayments': ({ months, currency }) => describePayments(months, (amount) => formatCurrency(amount, currency)),
  'loanOverview.fillMonths': ({ months }) => fillMonths(months),
  'loanOverview.matchPurchases': ({ purchases, query }) => names(matchPurchases(purchases, query)),
  'loanOverview.monthlyRateLabel': ({ rate }) => monthlyRateLabel(rate),
  'loanOverview.monthlyTotals': ({ purchases, payments }) => monthlyTotals(getLoanDeadlines(purchasesOf(purchases), payments)),
  'loanOverview.paidInstallments': ({ purchase, payments }) => paidInstallments(...purchasesOf([purchase]), payments),
  'loanOverview.purchaseEndDate': ({ purchase }) => purchaseEndDate(purchase),
  'loanOverview.sortPurchases': ({ purchases, payments, sort }) => names(sortPurchases(paidDown(purchases, payments), sort)),
  'loanOverview.splitPurchases': ({ purchases, payments }) => {
    const { active, paidOff, paidOffTotal } = splitPurchases(paidDown(purchases, payments))
    return { active: names(active), paidOff: names(paidOff), paidOffTotal }
  },
  'loanSummary.getItemizationGap': ({ owed, purchases, payments }) => getItemizationGap(owed, paidDown(purchases, payments)),
  'loanSummary.labelAllocationInstallments': ({ purchases, payments }) =>
    Object.fromEntries(labelAllocationInstallments(purchasesOf(purchases), payments)),
  'loanSummary.labelPaymentSplits': ({ purchases, payments }) => Object.fromEntries(labelPaymentSplits(purchasesOf(purchases), payments)),
  'loanSummary.splitPurchaseProgress': ({ purchase, payments }) => {
    const { importedPct, repaidPct, ...amounts } = splitPurchaseProgress(...paidDown([purchase], payments))
    return { ...amounts, importedPct: cents(importedPct), repaidPct: cents(repaidPct) }
  },
  'loanPicker.hasLoanPickerStep': ({ loanCount, openedFrom }) =>
    hasLoanPickerStep({ loanCount, lockedLoanAccountId: openedFrom, isEditing: false }),
  'loanPicker.nextDeadlineInCycle': ({ purchases, payments, cycleEnd }) => {
    const next = nextDeadlineInCycle(getLoanDeadlines(purchasesOf(purchases), payments), cycleEnd)
    return next && { dueDate: next.dueDate, total: next.total }
  },
  'loanPicker.resolveInitialLoanId': ({ loans, openedFrom }) => resolveInitialLoanId(loans.map((name) => ({ id: name })), openedFrom, 'none'),
  'loanPicker.sortLoanChoices': ({ choices }) => names(sortLoanChoices(choices)),
  'loanRepayment.exceedsOutstanding': ({ amount, outstanding }) => exceedsOutstanding(amount, outstanding),
  'loanRepayment.getRepaymentPresets': ({ outstanding, due }) => {
    const { installment, full, defaultPreset } = getRepaymentPresets(outstanding, due === null ? null : { total: due })
    return { installment, full, opensOn: defaultPreset === 'installment' ? installment : null }
  },
  'loanRepayment.previewLoanAllocation': ({ purchases, payments, amount, date }) =>
    previewLoanAllocation(inOrder(purchases), payments, amount, date).rows
      .map(({ purchaseName, installmentNumber, termMonths, applied, remainingAfter }) => ({ purchaseName, installmentNumber, termMonths, applied, remainingAfter })),
  'loanRepayment.summariseRepayment': ({ purchases, payments, amount, date, outstanding }) => {
    const { after, overpays, installments } = summariseRepayment({
      outstanding, deadline: null, amount, date, purchases: inOrder(purchases), allocations: payments, today: atNoon(date),
    })
    return { after, overpays, installments }
  },
  'loans.formatOverdue': ({ daysUntil }) => formatOverdue(daysUntil),
  'loadState.resolveLoadState': (input) => resolveLoadState(input),
  'money.round2': ({ amount }) => round2(amount),
  'money.formatCurrency': ({ amount, currency }) => formatCurrency(amount, currency),
  // Every currency the app offers: the phone writes out their symbols, so a new one has to reach it.
  'money.formatEveryCurrency': ({ amount }) => Object.fromEntries(CURRENCIES.map(({ code }) => [code, formatCurrency(amount, code)])),
  'money.withCurrencySymbol': ({ figure, currency, symbol }) => withCurrencySymbol(figure, currency, symbol),
  'money.formatNumber': ({ value, minDecimals, maxDecimals }) =>
    formatNumber(value, { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals }),
  'money.parseTypedNumber': ({ typed }) => parseTypedNumber(typed),
  'monthJump.buildMonthNets': ({ entries, startDay, month, account }) =>
    buildMonthNets(entries, { startDay, currentKey: month, contextAccountId: account }),
  'monthJump.monthKeyOf': ({ date, startDay }) => monthKeyOf(date, startDay),
  'monthJump.monthName': ({ month }) => monthName(month),
  'periodCompare.compareToPrevious': ({ current, previous, against }) => {
    const compared = compareToPrevious(current, previous)
    return { ...compared, text: formatComparison(compared, against) }
  },
  'periodCompare.convertedNetWorthEffect': ({ currency, rates, entry }) => cents(convertedNetWorthEffect(entry, currency, parseRateRow(rates))),
  'periodCompare.likeForLikeWindows': ({ month, startDay, today }) => {
    const before = previousCycleKey(month)
    const windows = likeForLikeWindows(monthCycleRange(month, startDay), monthCycleRange(before, startDay), today)
    return { current: windows.current, previous: windows.previous, against: comparisonAgainst(before, windows) }
  },
  'periodCompare.summarizeRange': ({ entries, start, end, currency, rates }) => {
    const { income, expenses, excludedCurrencies } = summarizeRange(entries, start, end, currency, parseRateRow(rates))
    return { income: cents(income), expenses: cents(expenses), excludedCurrencies }
  },
  // What a sync leaves behind, on both sides.
  'queueDrain.drainWith': (scenario) => runQueueScenario(scenario),
  'queueItemTitle.itemNote': ({ item }) => itemNote(itemOf(item)),
  'queueItemTitle.itemTitle': ({ item }) => itemTitle(itemOf(item)),
  'queueState.applyKeepMine': ({ queue, id }) => applyKeepMine(queue.map(itemOf), id, NOW).map(agedItem),
  'queueState.canKeepMine': ({ item }) => canKeepMine(itemOf(item)),
  'queueState.describeConflict': ({ item }) => describeConflict(itemOf(item)),
  'queueState.editQueuedInsert': ({ queue, rowId, values }) => {
    const { queue: after, edited } = editQueuedInsert(queue.map(itemOf), rowId, values)
    return { queue: after.map(plainItem), edited }
  },
  'queueState.holdsChange': ({ row, payload }) => holdsChange(row, payload),
  'queueState.isDuplicateRowId': (error) => isDuplicateRowId(error),
  'queueState.removeFlagged': ({ queue, id }) => removeFlagged(queue.map(itemOf), id ?? undefined).kept.map((item) => item.id),
  'queueState.retryFailed': ({ queue, id }) => retryFailed(queue.map(itemOf), id).map(plainItem),
  'quickLog.parseQuickLogAmount': ({ text, numberLocale }) => parseQuickLogAmount(text, numberLocale),
  // A column that is left open is undefined there, and not in the file at all.
  'quickLog.resolveQuickLog': (input) => JSON.parse(JSON.stringify(resolveQuickLog(input))),
  'quickLog.transactionNeedsReview': (entry) => transactionNeedsReview(entry),
  'quickLogReceipt.resolveQuickLogReceipt': (input) => JSON.parse(JSON.stringify(resolveQuickLogReceipt(input))),
  'ruleOrder.matchRule': ({ rules, description }) => matchRule(rules, description)?.id ?? null,
  'readState.offlineUnavailable': (input) => offlineUnavailable(input),
  'readState.offlineNoCopyMessage': ({ label }) => offlineNoCopyMessage(label),
  'recurringTransactions.activeRecurringRows': ({ entries }) => activeRecurringRows(entries).map(({ id }) => id),
  'recurringTransactions.computeNextDueDate': ({ date, interval, from }) => day(computeNextDueDate(date, interval, atMidnight(from))),
  'recurringTransactions.dueRecurringPosts': ({ entries, today }) =>
    dueRecurringPosts(activeRecurringRows(entries), today).map(({ source, date }) => ({ id: source.id, date })),
  'runningBalance.balanceEffects': ({ accounts, entry }) => Object.fromEntries(balanceEffects(entry, accountTypes(accounts))),
  'runningBalance.buildRunningBalanceMap': ({ accounts, entries }) => Object.fromEntries(buildRunningBalanceMap(accounts, entries)),
  'savedFilters.describeFilter': (filter) => describeFilter(filter),
  'savedFilters.parseFilter': ({ stored }) => parseFilter(stored),
  'scheduledBalances.scheduledByAccount': ({ accounts, entries, today }) => Object.fromEntries(scheduledByAccount(accounts, entries, today)),
  'scheduledBalances.scheduledNetWorth': ({ accounts, entries, today, currency, rates }) =>
    scheduledNetWorth(accounts, entries, today, currency, converterTo(parseRateRow(rates), currency)),
  'scheduledBalances.afterScheduledLabel': ({ scheduled, currency }) => afterScheduledLabel(scheduled, currency, formatCurrency),
  'spendingAlerts.spendingAlerts': ({ budgets, entries, threshold, daysLeft, today }) =>
    spendingAlerts(budgets.map((budget) => ({ is_active: true, ...budget })), entries, threshold, daysLeft, today)
      .map(({ type, title, detail }) => ({ type, title, detail })),
  // The colors of index.css that the phone uses.
  'splitState.buildSplitRpcLines': ({ lines }) => buildSplitRpcLines(lines),
  'splitState.resolveSplit': ({ total, lines }) => resolveSplit(total, lines),
  'themeColors.themeColors': ({ theme }, expected) =>
    Object.fromEntries(Object.keys(expected).map((name) => [name, cssColor(theme, name)])),
  'themePreference.parseStoredTheme': ({ stored }) => parseStoredTheme(stored),
  'themePreference.resolveTheme': ({ preference, systemDark }) => resolveTheme(preference, systemDark),
  // As a row shows it.
  // What the form says under each field, where it only shows the first problem.
  'transactionFormSchema.buildTransactionSchema': ({ toCurrency, destinationNeedsCategory, ...given }) => {
    const schema = buildTransactionSchema({ destinationNeedsCategory, accountCurrency: () => toCurrency })
    const issues = schema.safeParse({ ...EMPTY_FORM, ...given }).error?.issues ?? []
    return Object.fromEntries(issues.toReversed().map(({ path, message }) => [path[0], message]))
  },
  'transactionKindChange.applyKindChange': ({ kind, ...values }) => applyKindChange(values, kind),
  'transactionTemplates.normalizeTemplateName': ({ name }) => normalizeTemplateName(name),
  'transactionTemplates.parseTemplateFields': ({ stored }) => parseTemplateFields(stored),
  'transactionTemplates.serializeTemplateFields': (values) => serializeTemplateFields(values),
  'transactionWindow.amountDisplay': ({ entry, account }) => {
    const { sign, value, currency } = amountDisplay(entry, account)
    return `${sign}${formatCurrency(value, currency)}`
  },
  'transactionWindow.dayLabel': ({ date, today }) => {
    const format = (date) => formatEntryDate(date, { today: atNoon(today) })
    return dayLabel(date, today, { short: format, full: format })
  },
  'transactionWindow.groupByDay': ({ entries, account, sort }) =>
    groupByDay(entries, account, sort).map(({ items, ...group }) => ({ ...group, ids: items.map(({ id }) => id) })),
  // As a list, because the order of the currencies counts.
  'transactionWindow.netByCurrency': ({ entries, account }) => Object.entries(netByCurrency(entries, account)),
  // In the default currency, as Activity sorts them.
  'transactionWindow.sortByAmount': ({ entries, sort, currency, rates }) =>
    sortByAmount(entries, sort, (entry) => amountInCurrency(entry, currency, parseRateRow(rates))).map(({ id }) => id),
  'transferCredit.destinationAmountFor': ({ toCurrency, ...entry }) => destinationAmountFor(entry, toCurrency),
  'transferCredit.needsAmountReceived': ({ toCurrency, ...entry }) => needsAmountReceived(entry, toCurrency),
  'transferCredit.paySourceAmounts': ({ received, from, to, rates }) => {
    const table = parseRateRow(rates)
    return paySourceAmounts(received, from, to, (amount, source, target) => converterTo(table, target)(amount, source))
  },
  'transferCredit.paymentCredit': (entry) => paymentCredit(entry),
  'transferCredit.transferCredit': (entry) => transferCredit(entry),
  'undoRestore.restoreTransactionInput': ({ tx }) => restoreTransactionInput(tx),
  'utilizationTone.utilizationMeterTone': ({ pct, target }) => utilizationMeterTone(pct, target),
}

test('every rule has examples, and every example a rule', () => {
  assert.deepEqual(Object.keys(examples).sort(), Object.keys(RULES).sort())
})

for (const [name, run] of Object.entries(RULES)) {
  test(name, async () => {
    for (const { expected, ...given } of examples[name]) {
      setDisplayFormat(parsePreferences(given))
      assert.deepEqual(await run(given, expected), expected, JSON.stringify(given))
    }
  })
}
