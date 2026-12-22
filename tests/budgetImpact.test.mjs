import { test } from 'node:test'
import assert from 'node:assert/strict'
import { budgetForEntry, budgetLeft, entryBudgetImpact } from '../src/lib/budgetImpact.ts'

const range = { start: '2026-09-01', end: '2026-09-30' }
const tx = { type: 'expense', category_id: 'groceries', amount: 86.4, date: '2026-09-09', currency: 'USD', exchange_rate: null }
const budget = { category_id: 'groceries', currency: 'USD', amount: 600, spent: 412, effective_amount: 600 }

test('an expense shows its share of the category budget', () => {
  assert.deepEqual(entryBudgetImpact(tx, budget, range), { entry: 86.4, spent: 412, allowance: 600, currency: 'USD' })
})

test('rollover counts toward the allowance', () => {
  assert.equal(entryBudgetImpact(tx, { ...budget, effective_amount: 750 }, range).allowance, 750)
})

test('income, transfers and uncategorised entries have no budget impact', () => {
  assert.equal(entryBudgetImpact({ ...tx, type: 'income' }, budget, range), null)
  assert.equal(entryBudgetImpact({ ...tx, type: 'transfer' }, budget, range), null)
  assert.equal(entryBudgetImpact({ ...tx, category_id: null }, budget, range), null)
})

test('no budget, another category, or outside the budget range shows nothing', () => {
  assert.equal(entryBudgetImpact(tx, null, range), null)
  assert.equal(entryBudgetImpact(tx, { ...budget, category_id: 'dining' }, range), null)
  assert.equal(entryBudgetImpact({ ...tx, date: '2026-10-01' }, budget, range), null)
})

test('converts another currency the way budget spend does', () => {
  const r = entryBudgetImpact({ ...tx, currency: 'PHP', amount: 1000, exchange_rate: 0.018 }, budget, range)
  assert.equal(r.entry, 18)
})

test('an unrated foreign currency is not guessed at', () => {
  assert.equal(entryBudgetImpact({ ...tx, currency: 'PHP' }, budget, range), null)
})

test('a zero allowance has no share to show', () => {
  assert.equal(entryBudgetImpact(tx, { ...budget, amount: 0, effective_amount: 0 }, range), null)
})

test('spent never reads lower than the entry itself (stale cache)', () => {
  assert.equal(entryBudgetImpact(tx, { ...budget, spent: 0 }, range).spent, 86.4)
})

test('a foreign entry converts with the exchange-rate table (LED-136)', async () => {
  const { entryBudgetImpact } = await import('../src/lib/budgetImpact.ts')
  const rates = { base: 'PHP', rates: { USD: 1 / 56 }, overrides: {}, asOf: null, fetchedAt: null }
  const foreign = { type: 'expense', category_id: 'c1', amount: 10, date: '2026-09-10', currency: 'USD', exchange_rate: 1 }
  const budget = { category_id: 'c1', currency: 'PHP', amount: 1000 }
  const range = { start: '2026-09-01', end: '2026-09-30' }
  assert.equal(entryBudgetImpact(foreign, budget, range), null)
  assert.ok(Math.abs(entryBudgetImpact(foreign, budget, range, rates).entry - 560) < 1e-9)
})

test('a subcategory budget shows only entries tagged with its subcategory', () => {
  const subBudget = { ...budget, subcategory_id: 'produce' }
  assert.equal(entryBudgetImpact({ ...tx, subcategory_id: 'produce' }, subBudget, range).entry, 86.4)
  assert.equal(entryBudgetImpact({ ...tx, subcategory_id: 'snacks' }, subBudget, range), null)
  assert.equal(entryBudgetImpact(tx, subBudget, range), null)
})

test('a subcategory budget wins over its category, and another subcategory falls back to the category (LED-376)', () => {
  const whole = { id: 'whole', category_id: 'food', subcategory_id: null }
  const coffee = { id: 'coffee', category_id: 'food', subcategory_id: 'coffee' }
  assert.equal(budgetForEntry([whole, coffee], { category_id: 'food', subcategory_id: 'coffee' }), coffee)
  assert.equal(budgetForEntry([whole, coffee], { category_id: 'food', subcategory_id: 'lunch' }), whole)
  assert.equal(budgetForEntry([coffee], { category_id: 'food', subcategory_id: null }), undefined)
  assert.equal(budgetForEntry([whole], { category_id: null }), undefined)
})

test('what a budget has left counts rollover and goes negative when overspent (LED-376)', () => {
  assert.equal(budgetLeft({ amount: 600, spent: 445.05 }), 154.95)
  assert.equal(budgetLeft({ amount: 600, effective_amount: 650, spent: 662 }), -12)
  assert.equal(budgetLeft({ amount: 0, spent: 5 }), null)
})
