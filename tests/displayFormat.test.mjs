import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { dueCardReminders } from '../src/lib/cardReminders.ts'
import { getCardDateInfo } from '../src/lib/cardPayment.ts'
import { abbreviateTick, axisDateTick } from '../src/lib/chartTicks.ts'
import { DEFAULT_DISPLAY_FORMAT, displayFormatKey, setDisplayFormat } from '../src/lib/displayFormat.ts'
import { ratesAsOfLabel } from '../src/lib/exchangeRates.ts'
import { monthlyRateLabel } from '../src/lib/loanOverview.ts'
import { formatCurrency } from '../src/lib/money.ts'
import { overspendingWindow } from '../src/lib/overspending.ts'
import { comparisonAgainst, formatComparison } from '../src/lib/periodCompare.ts'
import { parsePreferences } from '../src/lib/preferences.ts'
import { customRangeLabel, getReportRange } from '../src/lib/reportCycle.ts'
import { getLookbackBuckets, lookbackNote } from '../src/lib/reportLookback.ts'

// Money, numbers, dates and ranges in each format are in shared/examples. These are the sentences and labels built from them.

const today = new Date(2026, 11, 22)
const choose = (stored) => setDisplayFormat(parsePreferences(stored))
/** Intl separates with no-break spaces; the tests read them as plain ones. */
const plain = (text) => text.replace(/\s/g, ' ')

afterEach(() => setDisplayFormat(DEFAULT_DISPLAY_FORMAT))

test('the key changes with either format, and only then', () => {
  const key = displayFormatKey(parsePreferences({}))
  assert.equal(displayFormatKey(parsePreferences({ txView: 'grouped' })), key)
  assert.notEqual(displayFormatKey(parsePreferences({ dateFormat: 'DMY' })), key)
  assert.notEqual(displayFormatKey(parsePreferences({ numberLocale: 'de-DE' })), key)
})

test('the number format reaches percentages, rates, reminders and chart ticks', () => {
  assert.equal(abbreviateTick(12500), '12.5k')
  choose({ numberLocale: 'de-DE' })
  assert.equal(formatComparison({ pct: 4.2, direction: 'down' }, 'in Nov'), '4,2% less than in Nov')
  assert.equal(abbreviateTick(12500), '12,5k')
  assert.equal(monthlyRateLabel(0.4583), '0,4583% a month')
  const [reminder] = dueCardReminders([{
    id: 'c', name: 'Visa', currency: 'EUR', statementDays: null, dueDays: 0, remainingToPay: 1500, reminderDays: 3,
  }], '2026-12-22')
  assert.equal(plain(reminder.body), 'Payment due today. Remaining: 1.500,00 €.')
})

test('a file can fix its own number format, whatever is chosen', () => {
  choose({ numberLocale: 'fr-FR' })
  assert.equal(plain(formatCurrency(1234.5, 'PHP', { currencyDisplay: 'code' }, 'en-US')), 'PHP 1,234.50')
})

test('day first reads through every label', () => {
  choose({ dateFormat: 'DMY' })
  assert.equal(getReportRange('2026-12', 25).label, '25 Dec – 24 Jan 2027')
  assert.equal(customRangeLabel('2026-12-01', '2026-12-22'), '1 Dec – 22 Dec 2026')
  assert.equal(getLookbackBuckets('30d', today).at(-1).label, '22 Dec')
  assert.equal(lookbackNote('90d', null, today), 'By week, 23 Sep – 22 Dec')
  assert.equal(comparisonAgainst('2026-11', { previous: { start: '2026-11-01', end: '2026-11-22' }, partial: true }), 'by 22 Nov')
  assert.equal(getCardDateInfo(28, today).label, '28 Dec')
  assert.equal(overspendingWindow('weekly', { start: '2026-11-30', end: '2026-12-06' }, today).chip, '30 Nov to 6 Dec')
  assert.equal(ratesAsOfLabel({ asOf: '2026-12-21' }), '21 Dec')
})

test('year first keeps its year everywhere but on a chart axis', () => {
  choose({ dateFormat: 'YMD' })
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
