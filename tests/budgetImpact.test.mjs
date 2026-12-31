import { test } from 'node:test'
import assert from 'node:assert/strict'
import { budgetLeft, entryBudgetImpact } from '../src/lib/budgetImpact.ts'

// What an entry is of its budget is in shared/examples/budgetImpact.json.

test('without a budget there is nothing to show', () => {
  const tx = { type: 'expense', category_id: 'groceries', amount: 86.4, date: '2026-09-09', currency: 'USD', exchange_rate: null }
  assert.equal(entryBudgetImpact(tx, null, { start: '2026-09-01', end: '2026-09-30' }), null)
})

test('what a budget has left counts rollover and goes negative when overspent (LED-376)', () => {
  assert.equal(budgetLeft({ amount: 600, spent: 445.05 }), 154.95)
  assert.equal(budgetLeft({ amount: 600, effective_amount: 650, spent: 662 }), -12)
  assert.equal(budgetLeft({ amount: 0, spent: 5 }), null)
})
