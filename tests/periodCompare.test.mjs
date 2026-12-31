import { test } from 'node:test'
import assert from 'node:assert/strict'
import { netWorthEffect, formatComparison, comparisonAgainst } from '../src/lib/periodCompare.ts'

test('net worth effect: transfers cost only their fee, card payments nothing', () => {
  assert.equal(netWorthEffect({ date: '', type: 'income', amount: 50 }), 50)
  assert.equal(netWorthEffect({ date: '', type: 'expense', amount: 30 }), -30)
  assert.equal(netWorthEffect({ date: '', type: 'expense', amount: 30, to_account_id: 'card' }), 0)
  assert.equal(netWorthEffect({ date: '', type: 'transfer', amount: 500, transfer_fee: 15 }), -15)
  assert.equal(netWorthEffect({ date: '', type: 'transfer', amount: 500 }), 0)
})

test('a picked range is compared against the days before it, not a month (LED-371)', () => {
  const w = { previous: { start: '2026-08-25', end: '2026-08-28' }, partial: false }
  assert.equal(formatComparison({ pct: 5, direction: 'up' }, comparisonAgainst(null, w)), '5% more than in the 4 days before')
})
