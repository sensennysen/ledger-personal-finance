import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FIRST_RUN_STEPS, getStepStatus, isSettingUp } from '../src/lib/firstRunChecklist.ts'

const states = (progress) => Object.fromEntries(getStepStatus(progress).map((step) => [step.id, step.state]))

test('steps follow the real dependency chain: the cycle is set, then an account, then an entry', () => {
  assert.deepEqual(FIRST_RUN_STEPS.map((step) => step.id), ['cycle', 'account', 'transaction'])
})

test('one step is next at a time (LED-374)', () => {
  assert.deepEqual(states({ hasAccount: false, hasTransaction: false }), { cycle: 'done', account: 'next', transaction: 'later' })
  assert.deepEqual(states({ hasAccount: true, hasTransaction: false }), { cycle: 'done', account: 'done', transaction: 'next' })
  assert.deepEqual(states({ hasAccount: true, hasTransaction: true }), { cycle: 'done', account: 'done', transaction: 'done' })
})

test('Home is the setup steps until the first entry or a skip', () => {
  assert.equal(isSettingUp({ hasTransaction: false, dismissed: false, known: true }), true)
  assert.equal(isSettingUp({ hasTransaction: true, dismissed: false, known: true }), false)
  assert.equal(isSettingUp({ hasTransaction: false, dismissed: true, known: true }), false)
})

test('a read that has not answered, or failed, never locks the nav or hides Home (LED-95)', () => {
  assert.equal(isSettingUp({ hasTransaction: false, dismissed: false, known: false }), false)
})
