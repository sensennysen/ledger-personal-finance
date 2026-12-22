import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCycleSpending, comingUpDue, paydaysInCycle } from '../src/lib/cycleSpending.ts'

const spend = (date, amount, extra = {}) => ({ type: 'expense', date, amount, currency: 'USD', ...extra })

test('spending adds up day by day and stops at today', () => {
  const result = buildCycleSpending([
    spend('2026-12-01', 100), spend('2026-12-10', 50), spend('2026-12-23', 999),
    spend('2026-11-01', 120), spend('2026-11-22', 80), spend('2026-11-29', 10),
    { type: 'income', date: '2026-12-15', amount: 5000, currency: 'USD' },
  ], '2026-12', 1, '2026-12-22', 'USD')
  assert.equal(result.points.length, 31)
  assert.equal(result.total, 150)
  assert.equal(result.lastDay, 22)
  assert.equal(result.points[8].current, 100)
  assert.equal(result.points[21].current, 150)
  assert.equal(result.points[22].current, null)
  assert.equal(result.points[29].previous, 210)
  assert.equal(result.points[30].previous, null)
  assert.equal(result.previousTotal, 200)
  assert.equal(result.previousDate, '2026-11-22')
})

test('a closed cycle compares with the whole of the one before, whatever their lengths', () => {
  const result = buildCycleSpending([spend('2026-11-30', 40), spend('2026-10-31', 70)], '2026-11', 1, '2026-12-22', 'USD')
  assert.equal(result.lastDay, 30)
  assert.equal(result.total, 40)
  assert.equal(result.previousTotal, 70)
  assert.equal(result.previousDate, '2026-10-31')
})

test('a cycle that starts mid-month counts its own days', () => {
  const result = buildCycleSpending([spend('2026-12-25', 5)], '2026-12', 25, '2026-12-26', 'USD')
  assert.equal(result.points[0].date.slice(8), '25')
  assert.ok(result.lastDay >= 1)
})

test('a currency with no rate is left out and named', () => {
  const result = buildCycleSpending([spend('2026-12-01', 10, { currency: 'JPY' })], '2026-12', 1, '2026-12-22', 'USD')
  assert.equal(result.total, 0)
  assert.deepEqual(result.excludedCurrencies, ['JPY'])
  assert.equal(result.hasPrevious, false)
})

test('paydays are the salary and repeating income inside the cycle, once per day', () => {
  const rows = [
    { type: 'income', date: '2026-12-15', payday: true }, { type: 'income', date: '2026-12-15', payday: true },
    { type: 'income', date: '2026-12-16', payday: false }, { type: 'income', date: '2026-12-30', payday: true },
    { type: 'expense', date: '2026-12-02', payday: true }, { type: 'income', date: '2027-01-15', payday: true },
  ]
  assert.deepEqual(paydaysInCycle(rows, '2026-12', 1), [15, 30])
})

test('Coming up counts what is due after the last payday it lists', () => {
  const rent = { type: 'expense', amount: 1650, date: '2027-01-01' }
  const pay = { type: 'income', amount: 2850, date: '2026-12-30' }
  assert.deepEqual(comingUpDue([{ type: 'expense', amount: 20, date: '2026-12-24' }, pay, rent]), { total: 1650, afterPayday: true, until: '2027-01-01' })
  assert.deepEqual(comingUpDue([rent, pay]), { total: 1650, afterPayday: false, until: '2027-01-01' })
  assert.equal(comingUpDue([pay]), null)
  assert.equal(comingUpDue([{ ...rent, amount: null }]), null)
})
