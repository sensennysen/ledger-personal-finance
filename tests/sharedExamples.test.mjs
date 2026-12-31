import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pickerGroupOrder } from '../src/lib/accountDefault.ts'
import { buildAccountsOverview, cardAmountDue } from '../src/lib/accountsOverview.ts'
import { UNREADABLE_AMOUNT, readAmount, showAmount, unreadableAmountMessage } from '../src/lib/amountText.ts'
import { getBudgetCycleRange } from '../src/lib/budgetCycle.ts'
import { budgetFigures } from '../src/lib/budgetFigures.ts'
import { nextRollover } from '../src/lib/budgetRollover.ts'
import { sumBudgetSpend } from '../src/lib/budgetSpend.ts'
import { budgetAlert, budgetMeterTone, budgetUsage } from '../src/lib/budgetUsage.ts'
import { buildCategoryBreakdown, topCategories } from '../src/lib/categoryBreakdown.ts'
import { sumConverted } from '../src/lib/convertedTotals.ts'
import { countedEnd, countsYet } from '../src/lib/countsYet.ts'
import { nextDayOfMonthDate } from '../src/lib/creditCards.ts'
import { getCurrentCycleMonthKey, monthCycleRange } from '../src/lib/cycleRange.ts'
import { buildCycleSpending, comingUpDue, paydaysInCycle } from '../src/lib/cycleSpending.ts'
import { dashboardComparisons } from '../src/lib/dashboardComparison.ts'
import { displayFormat, setDisplayFormat } from '../src/lib/displayFormat.ts'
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
import { resolveLoadState } from '../src/lib/loadState.ts'
import { getLoanDeadlines, getPurchaseInstallments, roundMoney } from '../src/lib/loanInstallments.ts'
import { formatOverdue } from '../src/lib/loans.ts'
import { formatCurrency, formatNumber, parseTypedNumber, round2, withCurrencySymbol } from '../src/lib/money.ts'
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
import { offlineNoCopyMessage, offlineUnavailable } from '../src/lib/readState.ts'
import { balanceEffects } from '../src/lib/runningBalance.ts'
import { afterScheduledLabel, scheduledByAccount, scheduledNetWorth } from '../src/lib/scheduledBalances.ts'
import { DEFAULT_ACCENT, SWATCHES } from '../src/lib/swatches.ts'
import { parseStoredTheme, resolveTheme } from '../src/lib/themePreference.ts'
import { paymentCredit, transferCredit } from '../src/lib/transferCredit.ts'
import { ACCOUNT_TYPE_LABELS, CURRENCIES } from '../src/types/index.ts'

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

/** What a purchase is called in the examples is also its id. */
const purchasesOf = (purchases) => purchases.map((purchase) => ({ ...purchase, id: purchase.name }))

/** What an account or a transfer's destination is called in the examples is also its id. */
const accountTypes = (accounts) => new Map(accounts.map((account) => [account.id, account.type]))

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
  'budgetRollover.nextRollover': ({ carriedIn, left, amount, behaviour }) => cents(nextRollover(carriedIn, left, amount, behaviour)),
  'budgetSpend.sumBudgetSpend': ({ budget, entries, start, end, rates }) => {
    const { spent, unrated } = sumBudgetSpend(entries, budget, start, end, parseRateRow(rates))
    return { spent: cents(spent), unrated }
  },
  'budgetUsage.budgetUsage': ({ spent, limit }) => {
    const { usedPct, barPct, over } = budgetUsage(spent, limit)
    return { usedPct, barPct: cents(barPct), over, tone: budgetMeterTone(barPct, over) }
  },
  'budgetUsage.budgetAlert': ({ spent, limit }) => budgetAlert(spent, limit),
  'categoryBreakdown.buildCategoryBreakdown': ({ entries, categories, currency, rates }) => {
    const { rows, excludedCurrencies } = buildCategoryBreakdown(entries, new Map(Object.entries(categories)), currency, parseRateRow(rates))
    return { rows: rows.map(({ name, amount }) => ({ name, amount: cents(amount) })), excludedCurrencies }
  },
  'categoryBreakdown.topCategories': ({ amounts }) => {
    const { top, other } = topCategories(amounts.map((amount) => ({ amount })))
    return { top: top.map(({ amount }) => amount), other }
  },
  'convertedTotals.sumConverted': ({ entries, currency, rates }) => {
    const { total, excludedCurrencies } = sumConverted(entries, currency, parseRateRow(rates))
    return { total: cents(total), excludedCurrencies }
  },
  'countsYet.countsYet': ({ date, today }) => countsYet(date, today),
  'countsYet.countedEnd': ({ end, today }) => countedEnd(end, today),
  'creditCards.nextDayOfMonthDate': (given) => day(nextDayOfMonthDate(given.day, atNoon(given.today))),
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
  'cycleSpending.paydaysInCycle': ({ rows, month, startDay }) => paydaysInCycle(rows, month, startDay),
  'cycleSpending.comingUpDue': ({ rows }) => comingUpDue(rows),
  'dashboardComparison.dashboardComparisons': ({ entries, month, startDay, today, currency, rates }) => {
    const { income, expenses, netWorthChange } = dashboardComparisons(entries, month, startDay, today, currency, parseRateRow(rates))
    return { income, expenses, netWorthChange: cents(netWorthChange) }
  },
  'displayFormat.displayFormat': ({ stored }) => {
    setDisplayFormat(parsePreferences(stored))
    return displayFormat()
  },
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
  'loanInstallments.getPurchaseInstallments': ({ purchase, payments }) => getPurchaseInstallments(...purchasesOf([purchase]), payments)
    .map(({ installmentNumber, dueDate, scheduledAmount, remainingAmount }) => ({ installmentNumber, dueDate, scheduledAmount, remainingAmount })),
  'loanInstallments.getLoanDeadlines': ({ purchases, payments }) => getLoanDeadlines(purchasesOf(purchases), payments)
    .map(({ dueDate, total, items }) => ({
      dueDate, total, items: items.map(({ purchaseName, installmentNumber, remainingAmount }) => ({ purchaseName, installmentNumber, remainingAmount })),
    })),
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
  'readState.offlineUnavailable': (input) => offlineUnavailable(input),
  'readState.offlineNoCopyMessage': ({ label }) => offlineNoCopyMessage(label),
  'runningBalance.balanceEffects': ({ accounts, entry }) => Object.fromEntries(balanceEffects(entry, accountTypes(accounts))),
  'scheduledBalances.scheduledByAccount': ({ accounts, entries, today }) => Object.fromEntries(scheduledByAccount(accounts, entries, today)),
  'scheduledBalances.scheduledNetWorth': ({ accounts, entries, today, currency, rates }) =>
    scheduledNetWorth(accounts, entries, today, currency, converterTo(parseRateRow(rates), currency)),
  'scheduledBalances.afterScheduledLabel': ({ scheduled, currency }) => afterScheduledLabel(scheduled, currency, formatCurrency),
  // The colors of index.css that the phone uses.
  'themeColors.themeColors': ({ theme }, expected) =>
    Object.fromEntries(Object.keys(expected).map((name) => [name, cssColor(theme, name)])),
  'themePreference.parseStoredTheme': ({ stored }) => parseStoredTheme(stored),
  'themePreference.resolveTheme': ({ preference, systemDark }) => resolveTheme(preference, systemDark),
  'transferCredit.paymentCredit': (entry) => paymentCredit(entry),
  'transferCredit.transferCredit': (entry) => transferCredit(entry),
}

test('every rule has examples, and every example a rule', () => {
  assert.deepEqual(Object.keys(examples).sort(), Object.keys(RULES).sort())
})

for (const [name, run] of Object.entries(RULES)) {
  test(name, () => {
    for (const { expected, ...given } of examples[name]) {
      setDisplayFormat(parsePreferences(given))
      assert.deepEqual(run(given, expected), expected, JSON.stringify(given))
    }
  })
}
