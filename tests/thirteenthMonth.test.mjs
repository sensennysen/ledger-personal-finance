import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  salaryOnlySelection,
  groupByMonth,
} from '../src/lib/thirteenthMonth.ts'

// Each name stands for one category; its id is derived from the name.
const rec = (id, date, name, categoryId) => ({
  id,
  date,
  category_id: name === undefined ? null : categoryId ?? `cat-${name}`,
  category: name === undefined ? null : { name },
})
// The categories flagged counts_as_salary (LED-236).
const salaryIds = new Set(['cat-Salary', 'cat-Wages'])

const records = [
  rec('a', '2026-08-08', 'Salary'),
  rec('b', '2026-08-30', 'Bonus'),
  rec('c', '2026-09-08', 'Salary'),
  rec('d', '2026-09-15', 'Freelance'),
  rec('e', '2026-09-20', undefined),
  rec('f', '2026-07-10', 'Wages'),
]

test('salary-only selection ticks flagged categories and skips uncategorised', () => {
  assert.deepEqual([...salaryOnlySelection(records, salaryIds)].sort(), ['a', 'c', 'f'])
})

test('the flag decides, not the name', () => {
  const rows = [
    rec('p', '2026-08-15', 'Acme pay', 'cat-acme'), // flagged, name not salary-like
    rec('q', '2026-08-15', 'Salary', 'cat-old-salary'), // salary-like name, not flagged
  ]
  assert.deepEqual([...salaryOnlySelection(rows, new Set(['cat-acme']))], ['p'])
  assert.deepEqual([...salaryOnlySelection(rows, new Set())], [])
})

test('renaming a flagged category keeps it salary', () => {
  const before = [rec('r', '2026-08-15', 'Salary', 'cat-1')]
  const after = [rec('r', '2026-08-15', 'Main job', 'cat-1')]
  const flagged = new Set(['cat-1'])
  assert.deepEqual([...salaryOnlySelection(before, flagged)], ['r'])
  assert.deepEqual([...salaryOnlySelection(after, flagged)], ['r'])
})

test('months ascend and records within a month are newest first', () => {
  const grouped = groupByMonth(records)
  assert.deepEqual(grouped.map(([k]) => k), ['2026-07', '2026-08', '2026-09'])
  assert.deepEqual(grouped[2][1].map((r) => r.id), ['e', 'd', 'c'])
})

import { pd851Checklist } from '../src/lib/thirteenthMonth.ts'

const inc = (...ids) => new Set(ids)

test('pd851Checklist ticks basic salary and crosses the three excluded kinds', () => {
  const rows = pd851Checklist([], inc(), salaryIds)
  assert.deepEqual(rows.map((r) => [r.id, r.counts]), [
    ['basic', true],
    ['overtime', false],
    ['allowances', false],
    ['other', false],
  ])
  assert.equal(rows.length, 4)
})

test('pd851Checklist counts ticked records that look like an excluded kind', () => {
  const rows = pd851Checklist(
    [
      rec('a', '2026-08-08', 'Salary'),
      rec('b', '2026-08-30', 'Bonus'),
      rec('c', '2026-09-01', 'Night differential'),
      rec('d', '2026-09-02', 'Freelance'),
      rec('e', '2026-09-03', 'Bonus'),
      rec('f', '2026-09-04', undefined),
    ],
    inc('a', 'b', 'c', 'd', 'f'),
    salaryIds,
  )
  const by = Object.fromEntries(rows.map((r) => [r.id, r.selected]))
  assert.deepEqual(by, { basic: 1, overtime: 1, allowances: 1, other: 1 })
})

test('an unticked record never counts toward a row', () => {
  const rows = pd851Checklist([rec('b', '2026-08-30', 'Bonus')], inc(), salaryIds)
  assert.equal(rows.every((r) => r.selected === 0), true)
})

test('each row also counts the records like it that are left out (LED-372)', () => {
  const rows = pd851Checklist(
    [rec('a', '2026-08-08', 'Salary'), rec('b', '2026-08-15', 'Salary'), rec('c', '2026-08-30', 'Freelance'), rec('d', '2026-09-02', 'Gift')],
    inc('a'),
    salaryIds,
  )
  assert.deepEqual(rows.map((r) => [r.id, r.selected, r.leftOut]), [['basic', 1, 1], ['overtime', 0, 0], ['allowances', 0, 0], ['other', 0, 2]])
})
