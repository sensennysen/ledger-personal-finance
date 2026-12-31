import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  converterTo,
  displayRate,
  effectiveRates,
  exchangeRateRows,
  feedUrl,
  lookupRate,
  missingCurrencies,
  parseRateRow,
  rateBetween,
  rateStatusLabel,
  unansweredQuotes,
} from '../src/lib/exchangeRates.ts'

// 1 USD buys 62.5 PHP and 0.8 EUR.
const table = (over = {}) => ({
  base: 'USD',
  rates: { PHP: 62.5, EUR: 0.8 },
  overrides: {},
  asOf: '2026-09-25',
  fetchedAt: '2026-09-26T08:00:00',
  ...over,
})

test('a stored row is read into a table; bad entries are dropped, a bad base is no table', () => {
  const parsed = parseRateRow({
    base: 'USD',
    rates: { PHP: 62.5, EUR: -1, JPY: 'x', XX: 3, gbp: 1 },
    overrides: [],
    as_of: '2026-09-25',
    fetched_at: null,
  })
  assert.deepEqual(parsed, { base: 'USD', rates: { PHP: 62.5 }, overrides: {}, asOf: '2026-09-25', fetchedAt: null })
  assert.equal(parseRateRow(null), null)
  assert.equal(parseRateRow({ base: 5, rates: {}, overrides: {}, as_of: null, fetched_at: null }), null)
})

test('the same currency is always 1, with or without a table', () => {
  assert.deepEqual(lookupRate(null, 'PHP', 'PHP'), { kind: 'rate', rate: 1, source: 'same' })
})

test('with no table, or a missing currency, there is no rate', () => {
  assert.deepEqual(lookupRate(null, 'PHP', 'USD'), { kind: 'none' })
  assert.deepEqual(lookupRate(table(), 'JPY', 'USD'), { kind: 'none' })
  assert.deepEqual(lookupRate(table(), 'USD', 'JPY'), { kind: 'none' })
  assert.equal(rateBetween(table(), 'JPY', 'PHP'), null)
})

test('rates run in both directions and through the base', () => {
  assert.equal(rateBetween(table(), 'USD', 'PHP'), 62.5)
  assert.equal(rateBetween(table(), 'PHP', 'USD'), 1 / 62.5)
  assert.ok(Math.abs(rateBetween(table(), 'EUR', 'PHP') - 62.5 / 0.8) < 1e-9)
  assert.ok(Math.abs(rateBetween(table(), 'PHP', 'EUR') - 0.8 / 62.5) < 1e-9)
})

test('a rate the user typed wins over the feed and is reported as an override', () => {
  const t = table({ overrides: { PHP: 60 } })
  assert.equal(rateBetween(t, 'USD', 'PHP'), 60)
  assert.equal(lookupRate(t, 'USD', 'PHP').source, 'override')
  assert.equal(lookupRate(t, 'USD', 'EUR').source, 'feed')
  assert.equal(lookupRate(t, 'PHP', 'EUR').source, 'override')
  assert.equal(effectiveRates(t).PHP, 60)
  assert.equal(effectiveRates(t).USD, 1)
})

test('an override for a currency the feed lacks still converts it', () => {
  const t = table({ overrides: { JPY: 150 } })
  assert.equal(rateBetween(t, 'JPY', 'USD'), 1 / 150)
})

test('converterTo converts what it can and returns null for the rest', () => {
  const toPhp = converterTo(table(), 'PHP')
  assert.equal(toPhp(10, 'USD'), 625)
  assert.equal(toPhp(10, 'PHP'), 10)
  assert.equal(toPhp(10, 'JPY'), null)
})

test('missingCurrencies names what has no rate', () => {
  assert.deepEqual(missingCurrencies(table(), ['PHP', 'JPY', 'USD'], 'USD'), ['JPY'])
  assert.deepEqual(missingCurrencies(null, ['PHP'], 'USD'), ['PHP'])
  assert.deepEqual(missingCurrencies(table({ overrides: { JPY: 150 } }), ['JPY'], 'USD'), [])
})

// ── the feed ────────────────────────────────────────────────

test('with no quotes the feed URL asks for the base alone', () => {
  assert.equal(feedUrl('USD', []), 'https://api.frankfurter.dev/v2/rates?base=USD')
})

test('unansweredQuotes names the currencies the feed skipped', () => {
  assert.deepEqual(unansweredQuotes(['EUR', 'PHP', 'XYZ'], { EUR: 0.8, PHP: 62 }), ['XYZ'])
})

test('displayRate prefers the override and says where it came from', () => {
  assert.deepEqual(displayRate(table({ overrides: { PHP: 60 } }), 'PHP'), { rate: 60, source: 'override' })
  assert.deepEqual(displayRate(table(), 'PHP'), { rate: 62.5, source: 'feed' })
  assert.equal(displayRate(table(), 'JPY'), null)
})

test('exchangeRateRows lists the base at 1, then every other currency sorted, override over feed (LED-180)', () => {
  assert.deepEqual(exchangeRateRows(table({ overrides: { PHP: 60 } })), [
    { currency: 'USD', rate: 1, source: 'base', asOf: '2026-09-25' },
    { currency: 'EUR', rate: 0.8, source: 'feed', asOf: '2026-09-25' },
    { currency: 'PHP', rate: 60, source: 'override', asOf: '2026-09-25' },
  ])
})

// The Data deletion page is outside the app shell, and its export card calls useBudgets there.
// A hook that needs the rates provider would blank that page for a signed-in user (found live, LED-136).
import { readFileSync } from 'node:fs'

test('useBudgets reads the rates without requiring their provider', () => {
  const source = readFileSync('src/hooks/useBudgets.ts', 'utf8')
  assert.match(source, /useOptionalExchangeRates/)
  assert.doesNotMatch(source, /[^l]useExchangeRates\(/, 'useExchangeRates() throws outside ExchangeRatesProvider')
})

test('the only hook that requires the rates provider lives in the app shell', () => {
  const state = readFileSync('src/contexts/exchangeRatesState.ts', 'utf8')
  assert.match(state, /requires ExchangeRatesProvider/)
  assert.match(state, /export function useOptionalExchangeRates/)
})

// ── Settings rate status (LED-187) ──────────────────────────
test('with nothing needing a rate, the status never claims a fetch, even with a stale fetchedAt', () => {
  assert.equal(rateStatusLabel(null, 0), 'Rates · nothing to fetch')
  assert.equal(rateStatusLabel(table(), 0), 'Rates · nothing to fetch')
})

test('with a foreign account and no fetch yet, the status says so', () => {
  assert.equal(rateStatusLabel(null, 1), 'No rates fetched yet')
  assert.equal(rateStatusLabel(table({ fetchedAt: null }), 1), 'No rates fetched yet')
})

test('with a foreign account and a fetch, the status names the as-of date and fetched time', () => {
  const label = rateStatusLabel(table(), 1)
  assert.match(label, /^Rates as of .+, fetched .+$/)
  assert.doesNotMatch(label, /nothing to fetch|No rates fetched yet/)
})
