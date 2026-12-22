import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../src/pages/ThirteenthMonthPage.tsx', import.meta.url), 'utf8')

test('page source has no replacement characters', () => {
  assert.equal(src.includes('\uFFFD'), false)
})

test('the count of records is not colored as an expense', () => {
  assert.equal(/\bEXPENSE\b|text-expense/.test(src), false)
})
