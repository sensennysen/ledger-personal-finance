import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitCounted, scheduledIn, msUntilNextLocalMidnight } from '../src/lib/countsYet.ts'

test('splitCounted keeps order on both sides', () => {
  const rows = [{ date: '2026-10-01' }, { date: '2026-10-09' }, { date: '2026-10-04' }, { date: '2026-10-20' }]
  const { counted, scheduled } = splitCounted(rows, '2026-10-04')
  assert.deepEqual(counted.map((r) => r.date), ['2026-10-01', '2026-10-04'])
  assert.deepEqual(scheduled.map((r) => r.date), ['2026-10-09', '2026-10-20'])
})

test('scheduledIn takes only rows after today within the range', () => {
  const rows = [{ date: '2026-10-01' }, { date: '2026-10-09' }, { date: '2026-10-30' }]
  assert.deepEqual(scheduledIn(rows, '2026-09-25', '2026-10-24', '2026-10-04').map((r) => r.date), ['2026-10-09'])
  assert.deepEqual(scheduledIn(rows, '2026-08-25', '2026-09-24', '2026-10-04'), [])
})

test('the next local midnight is when today changes', () => {
  assert.equal(msUntilNextLocalMidnight(new Date(2026, 9, 5, 23, 59, 0)), 60_000)
  assert.equal(msUntilNextLocalMidnight(new Date(2026, 9, 5, 0, 0, 0)), 24 * 60 * 60 * 1000)
  // Month end rolls into the next month.
  assert.equal(msUntilNextLocalMidnight(new Date(2026, 9, 31, 12, 0, 0)), 12 * 60 * 60 * 1000)
})
