import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMonthsClamped, enrichLoanPurchase, getLoanDeadlines } from '../src/lib/loanInstallments.ts'
import { isPaidOff, sortPurchases, splitDueItems, splitPurchases } from '../src/lib/loanOverview.ts'

const purchase = (over) => ({
  id: over.name ?? 'p1', account_id: 'loan', name: 'Purchase', term_months: 3, monthly_installment: 100,
  total_payable: 300, opening_paid_amount: 0, first_due_date: '2027-01-05',
  ...over,
})
const names = (list) => list.map((item) => item.name)

// The pay-later loan from the 2026-12-21 review: 18 purchases due on the 5th, seen in December 2026.
// [name, monthly, term, months since it started]
const payLater = [
  ['Phone, 256 GB', 74.92, 12, 7], ['Laptop for work', 73.48, 24, 10], ['Refrigerator', 62.42, 12, 11],
  ['Air conditioner', 103.33, 6, 2], ['Washing machine', 50.35, 12, 13], ['Sofa', 53.33, 9, 4],
  ['Running shoes', 43, 3, 1], ['Headphones', 41.5, 6, 6], ['Dental implant', 120.35, 18, 5],
  ['Flight to Tokyo', 123.33, 6, 3], ['Office chair', 51.67, 6, 7], ['Microwave', 46.33, 3, 4],
  ['Tablet', 38.25, 12, 0], ['Gaming console', 41.58, 12, 14], ['Car tires', 93.33, 6, 8],
  ['Mattress', 57.5, 12, 9], ['Eyeglasses', 70, 3, 2], ['Stand mixer', 63.17, 6, 0],
].map(([name, monthly, term, monthsAgo]) => enrichLoanPurchase(purchase({
  name, monthly_installment: monthly, term_months: term,
  total_payable: Math.round(monthly * term * 100) / 100,
  opening_paid_amount: Math.round(monthly * Math.min(monthsAgo, term) * 100) / 100,
  first_due_date: addMonthsClamped('2027-01-05', -monthsAgo),
}), []))

test('paid off means exactly nothing left; an unknown balance counts as unpaid (LED-355)', () => {
  assert.equal(isPaidOff({ total_payable: 300, remaining_balance: 0 }), true)
  assert.equal(isPaidOff({ total_payable: 300, remaining_balance: 0.01 }), false)
  assert.equal(isPaidOff({ total_payable: 300 }), false)
})

test('what ends soonest comes first unless told otherwise, and the input is left alone (LED-355)', () => {
  const list = [
    purchase({ name: 'Long', term_months: 12, remaining_balance: 200, first_due_date: '2026-06-05' }),
    purchase({ name: 'Banana', term_months: 2, remaining_balance: 100, first_due_date: '2027-01-05' }),
    purchase({ name: 'Apple', term_months: 2, remaining_balance: 100, first_due_date: '2027-01-05' }),
  ]
  assert.deepEqual(names(sortPurchases(list)), ['Apple', 'Banana', 'Long'])
  assert.deepEqual(names(list), ['Long', 'Banana', 'Apple'])
})

test('the 18-purchase loan: what its active purchases cost a month, and in all (LED-355)', () => {
  const split = splitPurchases(payLater)
  assert.equal(split.monthlyTotal, 883.08)
  assert.equal(split.remainingTotal, 5246.77)
  assert.deepEqual(names(sortPurchases(split.active)).slice(0, 3), ['Eyeglasses', 'Refrigerator', 'Running shoes'])
  assert.equal(sortPurchases(split.active).at(-1).name, 'Laptop for work')
})

test('the Due card shows the four largest items and hides the rest only when there are several (LED-357)', () => {
  const [next] = getLoanDeadlines(payLater, [])
  const { top, rest } = splitDueItems(next.items)
  assert.deepEqual(top.map((item) => item.purchaseName), ['Flight to Tokyo', 'Dental implant', 'Air conditioner', 'Phone, 256 GB'])
  assert.equal(rest.length, 8)
  assert.deepEqual(splitDueItems(next.items.slice(0, 5)).rest, [])
  assert.deepEqual(splitDueItems([]), { top: [], rest: [] })
  assert.equal(splitDueItems(next.items, 0).rest.length, 12, 'a phone folds them all (LED-362)')
})
