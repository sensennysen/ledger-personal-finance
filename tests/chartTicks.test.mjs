import { test } from 'node:test'
import assert from 'node:assert/strict'
import { thinCategoryTicks } from '../src/lib/chartTicks.ts'

test('narrow charts show every other label, counted back from the newest (LED-204)', () => {
  const months = ['Oct 25', 'Nov 25', 'Dec 25', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct']
  assert.deepEqual(thinCategoryTicks(months, true), ['Oct 25', 'Dec 25', 'Feb', 'Apr', 'Jun', 'Aug', 'Oct'])
  assert.equal(thinCategoryTicks(months, true).at(-1), months.at(-1))
})

test('an even count still ends on the newest label and drops the oldest', () => {
  assert.deepEqual(thinCategoryTicks(['a', 'b', 'c', 'd'], true), ['b', 'd'])
})

test('with room, or too few points to thin, the chart keeps its own ticks', () => {
  assert.equal(thinCategoryTicks(['a', 'b', 'c', 'd', 'e'], false), undefined)
  assert.equal(thinCategoryTicks(['a', 'b'], true), undefined)
  assert.equal(thinCategoryTicks([], true), undefined)
})
