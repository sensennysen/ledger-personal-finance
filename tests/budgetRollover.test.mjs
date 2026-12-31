import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  canRollover, deficitOutcome, isDeficitBehaviour, budgetAllowance, nextCycleOpensAt,
} from '../src/lib/budgetRollover.ts'

test('only monthly budgets can roll over', () => {
  assert.equal(canRollover('monthly'), true)
  for (const p of ['weekly', 'quarterly', 'yearly']) assert.equal(canRollover(p), false)
})

test('deficitOutcome: the figure each radio shows', () => {
  assert.equal(deficitOutcome(600, 742.3, 'reset'), 600)
  assert.equal(Math.round(deficitOutcome(600, 742.3, 'carry') * 100), 45770)
})

test('deficitOutcome: carry never opens negative', () => {
  // overspend of $900 (spent $1500) exceeds the $600 budget: opens at 0, $300 is uncarried
  assert.equal(deficitOutcome(600, 1500, 'carry'), 0)
  assert.equal(deficitOutcome(600, 1200, 'carry'), 0)
  assert.equal(deficitOutcome(600, 1201, 'carry'), 0)
})

test('isDeficitBehaviour accepts only the two values', () => {
  assert.equal(isDeficitBehaviour('carry'), true)
  assert.equal(isDeficitBehaviour('reset'), true)
  for (const v of [null, undefined, '', 'CARRY', 1]) assert.equal(isDeficitBehaviour(v), false)
})

test('allowance: design example $600 with -$142.30 carried is $457.70', () => {
  const a = budgetAllowance(600, -142.3, true)
  assert.equal(a.carriedIn, -142.3)
  assert.ok(Math.abs(a.effective - 457.7) < 1e-9)
})

test('allowance: rollover off carries nothing', () => {
  assert.deepEqual(budgetAllowance(600, 80, false), { base: 600, carriedIn: 0, effective: 600 })
})

test('allowance: a new budget has nothing carried', () => {
  assert.deepEqual(budgetAllowance(600, 0, true), { base: 600, carriedIn: 0, effective: 600 })
})

test('allowance: effective never drops below zero', () => {
  assert.equal(budgetAllowance(100, -250, true).effective, 0)
})

test('next cycle: $742.30 against $600 under each setting', () => {
  assert.equal(nextCycleOpensAt(600, 0, 742.3, true, 'reset'), 600)
  assert.ok(Math.abs(nextCycleOpensAt(600, 0, 742.3, true, 'carry') - 457.7) < 1e-9)
})

test('next cycle: rollover off opens at base under either setting', () => {
  assert.equal(nextCycleOpensAt(600, 0, 742.3, false, 'carry'), 600)
  assert.equal(nextCycleOpensAt(600, 0, 400, false, 'reset'), 600)
})

test('next cycle: surplus carries on top of what was carried in', () => {
  assert.equal(nextCycleOpensAt(600, 50, 500, true, 'reset'), 750)
})

test('next cycle agrees with deficitOutcome when nothing was carried in', () => {
  for (const b of ['carry', 'reset']) {
    for (const spent of [0, 300, 600, 900, 1500]) {
      assert.equal(nextCycleOpensAt(600, 0, spent, true, b), deficitOutcome(600, spent, b))
    }
  }
})
