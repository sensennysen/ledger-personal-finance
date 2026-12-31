import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  WINDOW_STEP,
  signedAmount,
  amountDisplay,
  nextRowCount,
  sortByDate,
  sortByAmount,
  isAmountSort,
  dateSpan,
} from '../src/lib/transactionWindow.ts'

const tx = (overrides) => ({
  date: '2026-09-17',
  type: 'expense',
  amount: 10,
  currency: 'USD',
  exchange_rate: 1,
  to_account_id: null,
  ...overrides,
})

test('a long list grows one window step at a time', () => {
  assert.deepEqual(WINDOW_STEP, { desktop: 60, mobile: 30 })
  assert.equal(nextRowCount(WINDOW_STEP.desktop, WINDOW_STEP.desktop, 2000), 120)
  assert.equal(nextRowCount(WINDOW_STEP.mobile, WINDOW_STEP.mobile, 2000), 60)
})

test('the window never grows past the total', () => {
  assert.equal(nextRowCount(60, 60, 100), 100)
  assert.equal(nextRowCount(100, 60, 100), 100)
})

test('sorts by date either way and keeps the incoming order within a day', () => {
  const rows = [
    tx({ date: '2026-09-16', id: 'a' }),
    tx({ date: '2026-09-17', id: 'b' }),
    tx({ date: '2026-09-16', id: 'c' }),
  ]
  assert.deepEqual(sortByDate(rows, 'newest').map((t) => t.id), ['b', 'a', 'c'])
  assert.deepEqual(sortByDate(rows, 'oldest').map((t) => t.id), ['a', 'c', 'b'])
  assert.deepEqual(rows.map((t) => t.id), ['a', 'b', 'c'])
})

test('the date span covers the earliest and latest rows, or is null when empty', () => {
  const rows = [tx({ date: '2026-03-02' }), tx({ date: '2025-09-14' }), tx({ date: '2026-09-17' })]
  assert.deepEqual(dateSpan(rows), { start: '2025-09-14', end: '2026-09-17' })
  assert.equal(dateSpan([]), null)
})

test('the value amountDisplay prints is the value signedAmount nets', () => {
  for (const [type, to] of [['income', null], ['expense', null], ['transfer', 'b'], ['expense', 'b']]) {
    for (const ctx of [undefined, 'a', 'b']) {
      const t = tx({ type, amount: 12.5, exchange_rate: 2, to_account_id: to })
      const { sign, value } = amountDisplay(t, ctx)
      const signed = signedAmount(t, ctx)
      if (sign === '+') assert.equal(value, signed)
      if (sign === '−') assert.equal(-value, signed)
    }
  }
})

// LED-241: Activity sorted by amount.
const usd = (tx) => (tx.currency === 'USD' ? tx.amount : tx.currency === 'EUR' ? tx.amount * 2 : null)

test('amount sorts rank by size, income and expense alike, largest or smallest first', () => {
  const rows = [
    tx({ id: 'a', amount: 20 }),
    tx({ id: 'b', type: 'income', amount: 500 }),
    tx({ id: 'c', amount: 75 }),
  ]
  assert.deepEqual(sortByAmount(rows, 'largest', usd).map((t) => t.id), ['b', 'c', 'a'])
  assert.deepEqual(sortByAmount(rows, 'smallest', usd).map((t) => t.id), ['a', 'c', 'b'])
  assert.deepEqual(rows.map((t) => t.id), ['a', 'b', 'c'], 'the input is not reordered')
})

test('amount sorts compare in one currency, and rows with no rate come last in either direction', () => {
  const rows = [
    tx({ id: 'usd', amount: 150 }),
    tx({ id: 'eur', currency: 'EUR', amount: 100 }), // 200 in USD
    tx({ id: 'jpy-big', currency: 'JPY', amount: 90000 }),
    tx({ id: 'jpy-small', currency: 'JPY', amount: 500 }),
  ]
  assert.deepEqual(sortByAmount(rows, 'largest', usd).map((t) => t.id), ['eur', 'usd', 'jpy-big', 'jpy-small'])
  assert.deepEqual(sortByAmount(rows, 'smallest', usd).map((t) => t.id), ['usd', 'eur', 'jpy-small', 'jpy-big'])
})

test('equal amounts keep the newest first', () => {
  const rows = [tx({ id: 'old', date: '2026-09-01' }), tx({ id: 'new', date: '2026-09-20' })]
  assert.deepEqual(sortByAmount(rows, 'largest', usd).map((t) => t.id), ['new', 'old'])
  assert.deepEqual(sortByAmount(rows, 'smallest', usd).map((t) => t.id), ['new', 'old'])
})

test('an amount sort orders the whole set past 1,000 rows, not a first page', () => {
  const rows = Array.from({ length: 2500 }, (_, i) => tx({ id: `r${i}`, amount: i + 1 }))
  const sorted = sortByAmount(rows, 'largest', usd)
  assert.equal(sorted.length, 2500)
  assert.equal(sorted[0].id, 'r2499')
  assert.equal(sorted.at(-1).id, 'r0')
})

test('only largest and smallest are amount sorts', () => {
  assert.deepEqual(['newest', 'oldest', 'largest', 'smallest'].map(isAmountSort), [false, false, true, true])
})
