import { test } from 'node:test'
import assert from 'node:assert/strict'
import { balanceAfterEdit, formBalance, planAccountSave } from '../src/lib/accountAdjustment.ts'

test('an unchanged balance needs no adjustment and keeps the payload whole', () => {
  const plan = planAccountSave(100, { name: 'Wallet', balance: 100 })
  assert.equal(plan.adjustment, null)
  assert.deepEqual(plan.updatePayload, { name: 'Wallet', balance: 100 })
})

test('no balance in the values means no adjustment', () => {
  const plan = planAccountSave(100, { name: 'Wallet' })
  assert.equal(plan.adjustment, null)
  assert.deepEqual(plan.updatePayload, { name: 'Wallet' })
})

test('a higher balance is an income adjustment and leaves the balance out of the update', () => {
  const plan = planAccountSave(100, { name: 'Wallet', balance: 130 })
  assert.deepEqual(plan.adjustment, { type: 'income', amount: 30 })
  assert.deepEqual(plan.updatePayload, { name: 'Wallet' })
})

test('a lower balance is an expense adjustment for the absolute gap', () => {
  const plan = planAccountSave(100, { balance: -20 })
  assert.deepEqual(plan.adjustment, { type: 'expense', amount: 120 })
  assert.equal('balance' in plan.updatePayload, false)
})

test('planning never mutates the values it was given', () => {
  const values = { name: 'Wallet', balance: 130 }
  planAccountSave(100, values)
  assert.deepEqual(values, { name: 'Wallet', balance: 130 })
})

test('a card that was paid too much keeps its balance when something else is edited', () => {
  const overpaid = { type: 'credit_card', balance: 50 }
  assert.equal(formBalance(overpaid), 0)
  assert.equal(balanceAfterEdit(overpaid, { type: 'credit_card', balance: 0 }), 50)
  assert.equal(planAccountSave(50, { name: 'Gold', balance: 50 }).adjustment, null)
  // So does a loan, and a card that becomes another kind of account.
  assert.equal(balanceAfterEdit({ type: 'loan', balance: 0.5 }, { type: 'loan', balance: 0 }), 0.5)
  assert.equal(balanceAfterEdit(overpaid, { type: 'checking', balance: 0 }), 50)
})

test('an amount that is changed becomes the balance, below zero for what is owed', () => {
  assert.equal(balanceAfterEdit({ type: 'credit_card', balance: 50 }, { type: 'credit_card', balance: 20 }), -20)
  const card = { type: 'credit_card', balance: -120.5 }
  assert.equal(formBalance(card), 120.5)
  assert.equal(balanceAfterEdit(card, { type: 'credit_card', balance: 120.5 }), -120.5)
  assert.equal(balanceAfterEdit(card, { type: 'credit_card', balance: 0 }), 0)
  assert.equal(balanceAfterEdit(card, { type: 'cash', balance: 120.5 }), 120.5)
  assert.equal(balanceAfterEdit({ type: 'cash', balance: -5 }, { type: 'cash', balance: 10 }), 10)
  assert.equal(balanceAfterEdit({ type: 'cash', balance: 10 }, { type: 'loan', balance: 10 }), -10)
})
