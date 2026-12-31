import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BUDGET_WARNING_THRESHOLD, budgetTone } from '../src/lib/budgetUsage.ts'

test('budgetTone: fine up to the threshold, gold above it, expense when over', () => {
  assert.equal(budgetTone(0, false), 'income')
  assert.equal(budgetTone(BUDGET_WARNING_THRESHOLD, false), 'income')
  assert.equal(budgetTone(BUDGET_WARNING_THRESHOLD + 1, false), 'gold')
  assert.equal(budgetTone(100, false), 'gold')
  assert.equal(budgetTone(101, false), 'expense')
  assert.equal(budgetTone(100, true), 'expense')
})
