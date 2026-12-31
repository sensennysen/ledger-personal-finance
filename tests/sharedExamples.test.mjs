import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pickerGroupOrder } from '../src/lib/accountDefault.ts'
import { buildAccountsOverview } from '../src/lib/accountsOverview.ts'
import { UNREADABLE_AMOUNT, readAmount, showAmount, unreadableAmountMessage } from '../src/lib/amountText.ts'
import { monthCycleRange } from '../src/lib/cycleRange.ts'
import { displayFormat, setDisplayFormat } from '../src/lib/displayFormat.ts'
import { formatDateRange, formatEntryDate } from '../src/lib/entryDate.ts'
import { scrubMessage } from '../src/lib/errorReport.ts'
import { converterTo, parseRateRow, ratesAsOfLabel } from '../src/lib/exchangeRates.ts'
import { resolveLoadState } from '../src/lib/loadState.ts'
import { roundMoney } from '../src/lib/loanInstallments.ts'
import { formatCurrency, formatNumber, parseTypedNumber, round2, withCurrencySymbol } from '../src/lib/money.ts'
import { parsePreferences } from '../src/lib/preferences.ts'
import { offlineNoCopyMessage, offlineUnavailable } from '../src/lib/readState.ts'
import { DEFAULT_ACCENT, SWATCHES } from '../src/lib/swatches.ts'
import { parseStoredTheme, resolveTheme } from '../src/lib/themePreference.ts'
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
  'accountsOverview.buildAccountsOverview': ({ accounts, baseCurrency, rates }) => {
    const { assets, liabilities, totals, convertedCurrencies, excludedCurrencies } = buildAccountsOverview(
      accounts.map((account) => ({ ...account, id: account.name })), baseCurrency, undefined, undefined,
      converterTo(parseRateRow(rates), baseCurrency),
    )
    return {
      assets: assets.map(({ account, balance, converted, excluded }) => ({ name: account.name, amount: balance, converted, excluded })),
      liabilities: liabilities.map(({ account, owed, convertedOwed, excluded }) => ({ name: account.name, amount: owed, converted: convertedOwed, excluded })),
      totals,
      convertedCurrencies,
      excludedCurrencies,
    }
  },
  'amountText.readAmount': ({ typed }) => {
    const read = readAmount(typed)
    return read === UNREADABLE_AMOUNT ? 'unreadable' : read
  },
  'amountText.showAmount': ({ amount }) => showAmount(amount),
  'amountText.unreadableAmountMessage': () => unreadableAmountMessage(),
  'cycleRange.monthCycleRange': ({ month, startDay }) => monthCycleRange(month, startDay),
  'displayFormat.displayFormat': ({ stored }) => {
    setDisplayFormat(parsePreferences(stored))
    return displayFormat()
  },
  'entryDate.formatEntryDate': ({ date, today, withYear }) => formatEntryDate(date, { today: atNoon(today), withYear }),
  'entryDate.formatDateRange': ({ start, end, today }) => formatDateRange(start, end, atNoon(today)),
  'errorReport.scrubMessage': ({ message }) => scrubMessage(message),
  // In whole cents, as a converted balance is shown and added up.
  'exchangeRates.converterTo': ({ amount, from, to, rates }) => {
    const converted = converterTo(parseRateRow(rates), to)(amount, from)
    return converted === null ? null : roundMoney(converted)
  },
  'exchangeRates.ratesAsOfLabel': ({ asOf }) => ratesAsOfLabel({ asOf }),
  'loadState.resolveLoadState': (input) => resolveLoadState(input),
  'money.round2': ({ amount }) => round2(amount),
  'money.formatCurrency': ({ amount, currency }) => formatCurrency(amount, currency),
  // Every currency the app offers: the phone writes out their symbols, so a new one has to reach it.
  'money.formatEveryCurrency': ({ amount }) => Object.fromEntries(CURRENCIES.map(({ code }) => [code, formatCurrency(amount, code)])),
  'money.withCurrencySymbol': ({ figure, currency, symbol }) => withCurrencySymbol(figure, currency, symbol),
  'money.formatNumber': ({ value, minDecimals, maxDecimals }) =>
    formatNumber(value, { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals }),
  'money.parseTypedNumber': ({ typed }) => parseTypedNumber(typed),
  'readState.offlineUnavailable': (input) => offlineUnavailable(input),
  'readState.offlineNoCopyMessage': ({ label }) => offlineNoCopyMessage(label),
  // The colors of index.css that the phone uses.
  'themeColors.themeColors': ({ theme }, expected) =>
    Object.fromEntries(Object.keys(expected).map((name) => [name, cssColor(theme, name)])),
  'themePreference.parseStoredTheme': ({ stored }) => parseStoredTheme(stored),
  'themePreference.resolveTheme': ({ preference, systemDark }) => resolveTheme(preference, systemDark),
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
