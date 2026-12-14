import assert from 'node:assert/strict'
import test from 'node:test'
import { dashboardComparisons } from '../src/lib/dashboardComparison.ts'

const tx = (date, type, amount, extra = {}) => ({ date, type, amount, currency: 'USD', ...extra })

test('an open cycle is compared day for day with the last one, and named by those days', () => {
  const rows = [
    tx('2026-11-03', 'income', 1000),
    tx('2026-11-20', 'income', 5000), // after day 14 of November: outside the like-for-like window
    tx('2026-12-05', 'income', 1100),
    tx('2026-11-04', 'expense', 200),
    tx('2026-12-06', 'expense', 150),
  ]
  const result = dashboardComparisons(rows, '2026-12', 1, '2026-12-14', 'USD')
  assert.equal(result.income.text, '↑ 10% vs Nov 1 – Nov 14')
  assert.equal(result.income.tone, 'good')
  assert.equal(result.expenses.text, '↓ 25% vs Nov 1 – Nov 14')
  assert.equal(result.expenses.tone, 'good')
})

test('a closed cycle is compared whole, and more spending is bad news', () => {
  const rows = [tx('2026-10-10', 'expense', 100), tx('2026-11-28', 'expense', 150)]
  const result = dashboardComparisons(rows, '2026-11', 1, '2026-12-14', 'USD')
  assert.equal(result.expenses.text, '↑ 50% vs Oct')
  assert.equal(result.expenses.tone, 'bad')
})

test('nothing last cycle is neutral, not a percentage', () => {
  const result = dashboardComparisons([tx('2026-12-02', 'income', 500)], '2026-12', 1, '2026-12-14', 'USD')
  assert.equal(result.income.text, 'Nothing in Nov 1 – Nov 14 to compare')
  assert.equal(result.income.tone, 'neutral')
})

test('net worth change counts this cycle up to today; transfers move only their fee, later rows not at all', () => {
  const rows = [
    tx('2026-12-02', 'income', 3200),
    tx('2026-12-03', 'expense', 86.4),
    tx('2026-12-04', 'transfer', 500, { transfer_fee: 2 }),
    tx('2026-12-20', 'expense', 999), // scheduled, after today
    tx('2026-11-30', 'income', 7000), // last cycle
  ]
  const { netWorthChange } = dashboardComparisons(rows, '2026-12', 1, '2026-12-14', 'USD')
  assert.equal(Math.round(netWorthChange * 100) / 100, 3111.6)
})
