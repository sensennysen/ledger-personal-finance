import { test } from 'node:test'
import assert from 'node:assert/strict'
import { editTransactionValues } from '../src/lib/editTransactionValues.ts'
import { transactionSchema } from '../src/components/transactions/transactionFormSchema.ts'

const saved = {
  type: 'expense', account_id: 'a1', to_account_id: null, category_id: 'c1', subcategory_id: 's1',
  amount: 12.5, currency: 'USD', exchange_rate: 1, destination_amount: null, description: 'Lunch', notes: 'n', date: '2026-09-01',
  transfer_fee: 0, is_recurring: true, recurrence_interval: 'monthly', recurrence_end_date: '2027-09-01', receipt_url: 'u1/r.jpg',
  tags: ['work', 'trip'], goal_id: 'g1',
}

test('an entry that is opened and saved without a change stays as it is', () => {
  const values = editTransactionValues({ ...saved, id: 't1', user_id: 'u1', created_at: 'x', updated_at: 'x', account: { id: 'a1' } })
  assert.deepEqual(transactionSchema.parse(values), saved)
})

test('every field of the form is filled in, so none is saved as empty', () => {
  assert.deepEqual(Object.keys(editTransactionValues(saved)).sort(), Object.keys(transactionSchema.shape).sort())
})

test('an old entry without tags and goal opens as well', () => {
  const values = editTransactionValues({ ...saved, exchange_rate: null, destination_amount: undefined, tags: undefined, goal_id: undefined })
  assert.deepEqual(transactionSchema.parse(values), { ...saved, tags: [], goal_id: null })
})
