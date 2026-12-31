import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spendByCategory } from '../src/lib/budgetSuggestions.ts'

const tx = (o) => ({ category_id: 'c1', amount: 100, date: '2026-09-10', currency: 'PHP', exchange_rate: null, ...o })

// 1 USD = 56 PHP.
const table = { base: 'PHP', rates: { USD: 1 / 56 }, overrides: {}, asOf: '2026-09-25', fetchedAt: '2026-09-26T08:00:00' }

test('last-cycle suggestions convert with the table too', () => {
  const rows = spendByCategory(
    [tx({ currency: 'USD', amount: 10, exchange_rate: 1 }), tx({ currency: 'EUR', exchange_rate: 1 })],
    '2026-09-01', '2026-09-30', 'PHP', table,
  )
  assert.equal(rows.length, 1)
  assert.ok(Math.abs(rows[0].spent - 560) < 1e-9)
  assert.deepEqual(rows[0].unrated, ['EUR'])
})
