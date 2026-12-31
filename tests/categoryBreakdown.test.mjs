import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCategoryBreakdown,
  rollupBreakdown,
  LIST_MAX_CATEGORIES,
  RANKED_TOP,
} from '../src/lib/categoryBreakdown.ts'

const tx = (overrides) => ({
  type: 'expense',
  amount: 10,
  currency: 'PHP',
  exchange_rate: 1,
  category_id: 'c1',
  subcategory_id: null,
  subcategory: null,
  ...overrides,
})

const categories = (n) =>
  new Map(Array.from({ length: n }, (_, i) => [`c${i + 1}`, { name: `Cat ${i + 1}`, color: `#${i}` }]))

/** n categories with distinct amounts, largest first: c1 = n, c2 = n - 1, ... */
const spread = (n) => buildCategoryBreakdown(
  Array.from({ length: n }, (_, i) => tx({ category_id: `c${i + 1}`, amount: n - i })),
  categories(n),
  'PHP',
).rows

test('12 categories are all listed; 13 roll up into top 8 plus Other', () => {
  assert.equal(LIST_MAX_CATEGORIES, 12)
  const whole = rollupBreakdown(spread(12))
  assert.equal(whole.top.length, 12)
  assert.equal(whole.other, null)

  const ranked = rollupBreakdown(spread(13))
  assert.equal(ranked.top.length, RANKED_TOP)
  assert.equal(ranked.other.count, 5)
  assert.equal(ranked.other.amount, 5 + 4 + 3 + 2 + 1)

  assert.equal(rollupBreakdown(spread(34)).other.count, 26)
})

test('top shares plus the Other share add up to the whole', () => {
  const { top, other, total } = rollupBreakdown(spread(34))
  const sum = top.reduce((s, r) => s + r.share, 0) + other.share
  assert.ok(Math.abs(sum - 1) < 1e-9)
  assert.equal(total, (34 * 35) / 2)
})

test('subcategories split each category, remainder is "No subcategory"', () => {
  const { rows: [row] } = buildCategoryBreakdown(
    [
      tx({ amount: 6, subcategory_id: 's1', subcategory: { id: 's1', name: 'Coffee' } }),
      tx({ amount: 2, subcategory_id: 's1', subcategory: { id: 's1', name: 'Coffee' } }),
      tx({ amount: 2 }),
    ],
    categories(1),
    'PHP',
  )
  assert.deepEqual(row.subcategories.map((s) => [s.name, s.amount, s.share]), [
    ['Coffee', 8, 0.8],
    ['No subcategory', 2, 0.2],
  ])
})

test('a zero total never divides by zero', () => {
  const { rows } = buildCategoryBreakdown([tx({ amount: 0 })], categories(1), 'PHP')
  assert.equal(rows[0].share, 0)
  assert.equal(rows[0].subcategories[0].share, 0)
  assert.deepEqual(rollupBreakdown([]), { total: 0, top: [], other: null })
})

test('the Reports and Home Other line never stands for fewer than two categories (LED-227)', () => {
  // The Other row starts above LIST_MAX_CATEGORIES, so its tail is at least that minus RANKED_TOP plus one.
  const first = rollupBreakdown(spread(LIST_MAX_CATEGORIES + 1))
  assert.ok(first.other.count >= 2, `Other holds ${first.other.count}`)
})
