import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filteredEmptyMessage } from '../src/lib/filteredEmpty.ts'

const RANGE = 'Oct 2 – Nov 1'

test('a no-match search names the search, not an empty cycle (QA-004 / F-016b)', () => {
  const { title } = filteredEmptyMessage({ type: 'all', search: 'nothing-matches-qa', tag: null }, RANGE)
  assert.equal(title, 'No transactions match your filters')
  assert.doesNotMatch(title, /No transactions in/)
})
