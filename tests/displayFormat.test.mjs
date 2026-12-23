import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { dueCardReminders } from '../src/lib/cardReminders.ts'
import { getCardDateInfo } from '../src/lib/cardPayment.ts'
import { abbreviateTick, axisDateTick } from '../src/lib/chartTicks.ts'
import { DEFAULT_DISPLAY_FORMAT, displayFormat, displayFormatKey, setDisplayFormat } from '../src/lib/displayFormat.ts'
import { formatDateRange, formatEntryDate } from '../src/lib/entryDate.ts'
import { ratesAsOfLabel } from '../src/lib/exchangeRates.ts'
import { monthlyRateLabel } from '../src/lib/loanOverview.ts'
import { formatCurrency, formatNumber, parseTypedNumber, withCurrencySymbol } from '../src/lib/money.ts'
import { overspendingWindow } from '../src/lib/overspending.ts'
import { comparisonAgainst, formatComparison } from '../src/lib/periodCompare.ts'
import { parsePreferences } from '../src/lib/preferences.ts'
import { customRangeLabel, getReportRange } from '../src/lib/reportCycle.ts'
import { getLookbackBuckets, lookbackNote } from '../src/lib/reportLookback.ts'

const today = new Date(2026, 11, 22)
const choose = (stored) => setDisplayFormat(parsePreferences(stored))
/** Intl separates with no-break spaces; the tests read them as plain ones. */
const plain = (text) => text.replace(/\s/g, ' ')

afterEach(() => setDisplayFormat(DEFAULT_DISPLAY_FORMAT))

test('with nothing chosen, dates and money keep the default look', () => {
  choose({})
  assert.deepEqual(displayFormat(), { numberLocale: 'en-US', dateFormat: 'MDY' })
  assert.equal(formatEntryDate('2026-12-22', { today }), 'Dec 22')
  assert.equal(formatDateRange('2026-12-01', '2026-12-31', today), 'Dec 1 – 31')
  assert.equal(formatCurrency(-1234.5, 'USD'), '−$1,234.50')
  assert.equal(formatNumber(1234), '1,234')
  assert.equal(abbreviateTick(12500), '12.5k')
  assert.equal(withCurrencySymbol('12.5k', 'PHP', '₱'), '₱12.5k')
})

test('an unknown stored format falls back to the default instead of reaching Intl', () => {
  choose({ numberLocale: 'xx', dateFormat: 'DD/MM' })
  assert.deepEqual(displayFormat(), DEFAULT_DISPLAY_FORMAT)
})

test('the key changes with either format, and only then', () => {
  const key = displayFormatKey(parsePreferences({}))
  assert.equal(displayFormatKey(parsePreferences({ txView: 'grouped' })), key)
  assert.notEqual(displayFormatKey(parsePreferences({ dateFormat: 'DMY' })), key)
  assert.notEqual(displayFormatKey(parsePreferences({ numberLocale: 'de-DE' })), key)
})

test('the number format reaches money, counts, percentages and chart ticks', () => {
  choose({ numberLocale: 'de-DE' })
  assert.equal(plain(formatCurrency(-1234.5, 'EUR')), '−1.234,50 €')
  assert.equal(formatNumber(1234), '1.234')
  assert.equal(formatComparison({ pct: 4.2, direction: 'down' }, 'in Nov'), '4,2% less than in Nov')
  assert.equal(abbreviateTick(12500), '12,5k')
  assert.equal(monthlyRateLabel(0.4583), '0,4583% a month')
  assert.equal(plain(withCurrencySymbol('12,5k', 'EUR', '€')), '12,5k €')
  const [reminder] = dueCardReminders([{
    id: 'c', name: 'Visa', currency: 'EUR', statementDays: null, dueDays: 0, remainingToPay: 1500, reminderDays: 3,
  }], '2026-12-22')
  assert.equal(plain(reminder.body), 'Payment due today. Remaining: 1.500,00 €.')
})

test('French money keeps a true minus and groups with spaces', () => {
  choose({ numberLocale: 'fr-FR' })
  assert.equal(plain(formatCurrency(-1234.5, 'EUR')), '−1 234,50 €')
})

test('a file can fix its own number format, whatever is chosen', () => {
  choose({ numberLocale: 'fr-FR' })
  assert.equal(plain(formatCurrency(1234.5, 'PHP', { currencyDisplay: 'code' }, 'en-US')), 'PHP 1,234.50')
})

test('a malformed currency code still shows its amount', () => {
  assert.equal(formatCurrency(-12.5, 'pesos'), 'pesos −12.50')
})

test('day first reads through every date, range and label', () => {
  choose({ dateFormat: 'DMY' })
  assert.equal(formatEntryDate('2026-12-22', { today }), '22 Dec')
  assert.equal(formatEntryDate('2025-03-05', { today }), '5 Mar 2025')
  assert.equal(formatDateRange('2026-12-01', '2026-12-31', today), '1 – 31 Dec')
  assert.equal(formatDateRange('2025-12-01', '2025-12-31', today), '1 – 31 Dec 2025')
  assert.equal(formatDateRange('2026-11-25', '2026-12-24', today), '25 Nov – 24 Dec')
  assert.equal(formatDateRange('2026-12-25', '2027-01-24', today), '25 Dec 2026 – 24 Jan 2027')
  assert.equal(getReportRange('2026-12', 25).label, '25 Dec – 24 Jan 2027')
  assert.equal(customRangeLabel('2026-12-01', '2026-12-22'), '1 Dec – 22 Dec 2026')
  assert.equal(getLookbackBuckets('30d', today).at(-1).label, '22 Dec')
  assert.equal(lookbackNote('90d', null, today), 'By week, 23 Sep – 22 Dec')
  assert.equal(comparisonAgainst('2026-11', { previous: { start: '2026-11-01', end: '2026-11-22' }, partial: true }), 'by 22 Nov')
  assert.equal(getCardDateInfo(28, today).label, '28 Dec')
  assert.equal(overspendingWindow('weekly', { start: '2026-11-30', end: '2026-12-06' }, today).chip, '30 Nov to 6 Dec')
  assert.equal(ratesAsOfLabel({ asOf: '2026-12-21' }), '21 Dec')
})

test('year first always keeps its year, and a range ends with only what differs', () => {
  choose({ dateFormat: 'YMD' })
  assert.equal(formatEntryDate('2026-12-22', { today, withYear: false }), '2026-12-22')
  assert.equal(formatDateRange('2026-12-01', '2026-12-31', today), '2026-12-01 – 31')
  assert.equal(formatDateRange('2026-11-25', '2026-12-24', today), '2026-11-25 – 12-24')
  assert.equal(formatDateRange('2026-12-25', '2027-01-24', today), '2026-12-25 – 2027-01-24')
  assert.equal(customRangeLabel('2026-12-22', '2026-12-22'), '2026-12-22')
  // Only a chart axis drops it, where the note above the chart names it.
  assert.equal(axisDateTick(getLookbackBuckets('30d', today).at(-1).label), '12-22')
  for (const label of ['Dec 22', '22 Dec', 'Dec', 'Dec 25']) assert.equal(axisDateTick(label), label)
})

test('a report label can be fixed for a file, whatever is chosen', () => {
  choose({ dateFormat: 'YMD' })
  assert.equal(getReportRange('2026-12', 1, 'MDY').label, 'Dec 1 – Dec 31')
  assert.equal(customRangeLabel('2025-12-25', '2026-01-24', 'MDY'), 'Dec 25, 2025 – Jan 24, 2026')
})

test('a typed rate is read with the separators the app shows', () => {
  assert.equal(parseTypedNumber('58.12'), 58.12)
  assert.equal(parseTypedNumber(' 25,400.5 '), 25400.5)
  assert.equal(parseTypedNumber('.5'), 0.5)
  assert.equal(parseTypedNumber('58,12'), null)
  choose({ numberLocale: 'de-DE' })
  assert.equal(parseTypedNumber('58,12'), 58.12)
  assert.equal(parseTypedNumber('25.400,5'), 25400.5)
  assert.equal(parseTypedNumber('58.12'), null)
  choose({ numberLocale: 'fr-FR' })
  assert.equal(parseTypedNumber('25 400,5'), 25400.5)
  for (const text of ['', 'abc', '-5', '1,2,3']) assert.equal(parseTypedNumber(text), null, text)
})
