import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { UNREADABLE_AMOUNT, readAmount, showAmount, unreadableAmountMessage } from '../src/lib/amountText.ts'
import { monthCycleRange } from '../src/lib/cycleRange.ts'
import { displayFormat, setDisplayFormat } from '../src/lib/displayFormat.ts'
import { formatDateRange, formatEntryDate } from '../src/lib/entryDate.ts'
import { formatCurrency, formatNumber, parseTypedNumber, round2, withCurrencySymbol } from '../src/lib/money.ts'
import { parsePreferences } from '../src/lib/preferences.ts'
import { CURRENCIES } from '../src/types/index.ts'

// The rules the Android app has too. Its repository, ledger-android, keeps a copy of shared/examples and runs
// its Kotlin version of each rule against it, so a rule changed in one app alone fails that app's tests.
const folder = new URL('../shared/examples/', import.meta.url)
const examples = Object.fromEntries(readdirSync(folder).flatMap((file) =>
  Object.entries(JSON.parse(readFileSync(new URL(file, folder), 'utf8')))
    .map(([rule, cases]) => [`${file.replace('.json', '')}.${rule}`, cases])))

/** The app passes the current time, which is hardly ever midnight. */
const atNoon = (date) => new Date(`${date}T12:00`)

const RULES = {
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
  'money.round2': ({ amount }) => round2(amount),
  'money.formatCurrency': ({ amount, currency }) => formatCurrency(amount, currency),
  // Every currency the app offers: the phone writes out their symbols, so a new one has to reach it.
  'money.formatEveryCurrency': ({ amount }) => Object.fromEntries(CURRENCIES.map(({ code }) => [code, formatCurrency(amount, code)])),
  'money.withCurrencySymbol': ({ figure, currency, symbol }) => withCurrencySymbol(figure, currency, symbol),
  'money.formatNumber': ({ value, minDecimals, maxDecimals }) =>
    formatNumber(value, { minimumFractionDigits: minDecimals, maximumFractionDigits: maxDecimals }),
  'money.parseTypedNumber': ({ typed }) => parseTypedNumber(typed),
}

test('every rule has examples, and every example a rule', () => {
  assert.deepEqual(Object.keys(examples).sort(), Object.keys(RULES).sort())
})

for (const [name, run] of Object.entries(RULES)) {
  test(name, () => {
    for (const { expected, ...given } of examples[name]) {
      setDisplayFormat(parsePreferences(given))
      assert.deepEqual(run(given), expected, JSON.stringify(given))
    }
  })
}
