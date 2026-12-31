import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shiftMonthKey } from '../src/lib/monthJump.ts'

test('month keys shift across year boundaries', () => {
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12')
  assert.equal(shiftMonthKey('2025-12', 1), '2026-01')
  assert.equal(shiftMonthKey('2026-09', -24), '2024-09')
})
