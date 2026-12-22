import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildMerchantBreakdown } from '../src/lib/merchantBreakdown.ts'

const tx = (description, amount, rest = {}) => ({ type: 'expense', description, amount, currency: 'USD', ...rest })

test('one merchant however it was typed, largest first', () => {
  const { rows } = buildMerchantBreakdown([tx('Target', 20), tx(' target ', 30), tx('Rent', 900), tx('Pay', 5000, { type: 'income' })], 'USD')
  assert.deepEqual(rows, [{ displayName: 'Rent', amount: 900, count: 1 }, { displayName: 'Target', amount: 50, count: 2 }])
})

test('an expense with no rate is named, never counted at 1', () => {
  const { rows, excludedCurrencies } = buildMerchantBreakdown([tx('Target', 20), tx('Hotel', 9000, { currency: 'JPY' })], 'USD')
  assert.deepEqual(rows.map((row) => row.displayName), ['Target'])
  assert.deepEqual(excludedCurrencies, ['JPY'])
})

test('only the largest are kept', () => {
  assert.equal(buildMerchantBreakdown(Array.from({ length: 14 }, (_, i) => tx(`Shop ${i}`, i + 1)), 'USD').rows.length, 10)
})
