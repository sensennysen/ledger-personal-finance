import { test } from 'node:test'
import assert from 'node:assert/strict'
import { priorityChanges, topPriority } from '../src/lib/ruleOrder.ts'

const rules = [{ id: 'a', priority: 3 }, { id: 'b', priority: 2 }, { id: 'c', priority: 1 }]

test('moving a rule saves only the priorities that changed, highest at the top (LED-370)', () => {
  assert.deepEqual(priorityChanges(rules, ['b', 'a', 'c']), [{ id: 'b', priority: 3 }, { id: 'a', priority: 2 }])
  assert.deepEqual(priorityChanges(rules, ['a', 'b', 'c']), [])
})

test('rules that share a priority are told apart once one is moved', () => {
  const tied = [{ id: 'a', priority: 1 }, { id: 'b', priority: 1 }, { id: 'c', priority: 1 }]
  assert.deepEqual(priorityChanges(tied, ['c', 'a', 'b']), [{ id: 'c', priority: 3 }, { id: 'a', priority: 2 }])
})

test('a new rule goes above the others', () => {
  assert.equal(topPriority(rules), 4)
  assert.equal(topPriority([]), 1)
})
