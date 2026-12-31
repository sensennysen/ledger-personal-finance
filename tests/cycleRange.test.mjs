import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dateStr } from '../src/lib/cycleRange.ts'

test('dateStr pads month and day in local time', () => {
  assert.equal(dateStr(new Date(2026, 0, 5)), '2026-01-05')
})
