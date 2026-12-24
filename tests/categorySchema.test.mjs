import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CATEGORY_TYPE_LABELS, categorySchema, categoryTypesFor } from '../src/lib/categorySchema.ts'

test('a category added from an entry can only have a type that entry lists', () => {
  assert.deepEqual(categoryTypesFor('expense'), ['expense', 'both'])
  assert.deepEqual(categoryTypesFor('income'), ['income', 'both'])
  assert.deepEqual(categoryTypesFor(), ['expense', 'income', 'both'])
  for (const type of categoryTypesFor()) assert.ok(CATEGORY_TYPE_LABELS[type])
})

test('a category needs a name that is more than spaces', () => {
  const values = { name: ' Pets ', type: 'expense', color: '#6366f1', icon: '🐾', counts_as_salary: false }
  assert.equal(categorySchema.parse(values).name, 'Pets')
  assert.equal(categorySchema.safeParse({ ...values, name: '   ' }).success, false)
  assert.equal(categorySchema.safeParse({ ...values, name: 'x'.repeat(41) }).success, false)
})
