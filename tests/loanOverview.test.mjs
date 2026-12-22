import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addMonthsClamped, enrichLoanPurchase, getLoanDeadlines } from '../src/lib/loanInstallments.ts'
import { constantPayment, debtFreeMonth, describePayments, fillMonths, isPaidOff, matchPurchases, monthlyTotals, paidInstallments, purchaseEndDate, sortPurchases, splitDueItems, splitPurchases } from '../src/lib/loanOverview.ts'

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

test('due days in the same month add up, and a month with nothing due is absent (LED-355)', () => {
  const deadlines = getLoanDeadlines([
    purchase({ name: 'Fifth', term_months: 1, total_payable: 100, first_due_date: '2027-01-05' }),
    purchase({ name: 'Twentieth', term_months: 1, monthly_installment: 50.1, total_payable: 50.1, first_due_date: '2027-01-20' }),
    purchase({ name: 'Later', term_months: 1, total_payable: 100, first_due_date: '2027-03-05' }),
  ], [])
  assert.equal(deadlines.length, 3)
  assert.deepEqual(monthlyTotals(deadlines), [{ month: '2027-01', total: 150.1 }, { month: '2027-03', total: 100 }])
})

test('the debt-free month is the last one with something to pay, or null (LED-355)', () => {
  assert.equal(debtFreeMonth(getLoanDeadlines([purchase({})], [])), '2027-03')
  assert.equal(debtFreeMonth(getLoanDeadlines([purchase({ opening_paid_amount: 300 })], [])), null)
  assert.equal(debtFreeMonth([]), null)
})

test('a purchase ends on its last installment, clamped to the end of a short month (LED-355)', () => {
  assert.equal(purchaseEndDate(purchase({})), '2027-03-05')
  assert.equal(purchaseEndDate(purchase({ first_due_date: '2027-01-31', term_months: 2 })), '2027-02-28')
  assert.equal(purchaseEndDate(purchase({ term_months: 1 })), '2027-01-05')
})

test('paid off means exactly nothing left; an unknown balance counts as unpaid (LED-355)', () => {
  assert.equal(isPaidOff({ total_payable: 300, remaining_balance: 0 }), true)
  assert.equal(isPaidOff({ total_payable: 300, remaining_balance: 0.01 }), false)
  assert.equal(isPaidOff({ total_payable: 300 }), false)
})

test('sorts: ends soonest by default, most remaining, newest, with ties by name (LED-355)', () => {
  const list = [
    purchase({ name: 'Long', term_months: 12, remaining_balance: 200, first_due_date: '2026-06-05' }),
    purchase({ name: 'Banana', term_months: 2, remaining_balance: 100, first_due_date: '2027-01-05' }),
    purchase({ name: 'Apple', term_months: 2, remaining_balance: 100, first_due_date: '2027-01-05' }),
  ]
  assert.deepEqual(names(sortPurchases(list)), ['Apple', 'Banana', 'Long'])
  assert.deepEqual(names(sortPurchases(list, 'remaining')), ['Long', 'Apple', 'Banana'])
  assert.deepEqual(names(sortPurchases(list, 'newest')), ['Apple', 'Banana', 'Long'])
  assert.deepEqual(names(list), ['Long', 'Banana', 'Apple'], 'the input is left alone')
})

test('the 18-purchase loan: 14 months of payments, debt-free in February 2028 (LED-355)', () => {
  const deadlines = getLoanDeadlines(payLater, [])
  const months = monthlyTotals(deadlines)
  assert.equal(months.length, 14)
  assert.deepEqual(months[0], { month: '2027-01', total: 883.08 })
  assert.deepEqual(months[6], { month: '2027-07', total: 232.08 })
  assert.deepEqual(months[13], { month: '2028-02', total: 73.48 })
  assert.equal(debtFreeMonth(deadlines), '2028-02')
})

test('the 18-purchase loan: 12 active and 6 paid off, with their totals (LED-355)', () => {
  const split = splitPurchases(payLater)
  assert.equal(split.active.length, 12)
  assert.equal(split.paidOff.length, 6)
  assert.equal(split.monthlyTotal, 883.08)
  assert.equal(split.remainingTotal, 5246.77)
  assert.equal(split.paidOffTotal, 2361.15)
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

test('the chart keeps a bar for a month with nothing due (LED-358)', () => {
  assert.deepEqual(fillMonths([{ month: '2027-11', total: 5 }, { month: '2028-01', total: 5 }]), [
    { month: '2027-11', total: 5 }, { month: '2027-12', total: 0 }, { month: '2028-01', total: 5 },
  ])
  assert.deepEqual(fillMonths([]), [])
})

test('the caption names the amount the payments settle at (LED-358)', () => {
  const dollars = (amount) => `$${amount}`
  const of = (...totals) => totals.map((total, i) => ({ month: addMonthsClamped('2027-01-01', i).slice(0, 7), total }))
  assert.equal(describePayments(monthlyTotals(getLoanDeadlines(payLater, [])), dollars), 'Drops to $232.08 in July')
  assert.equal(describePayments(of(300, 200, 100), dollars), 'Drops to $200 in February', 'no repeats: the next drop')
  assert.equal(describePayments(of(100, 100, 100), dollars), 'The same each month until Mar 2027')
  assert.equal(describePayments(of(50, 100, 100), dollars), 'Ends in Mar 2027', 'a part-paid first month is no drop')
  assert.equal(describePayments(of(...Array(12).fill(9), 4), dollars), 'Drops to $4 in January 2028')
  assert.equal(describePayments([], dollars), '')
})

test('installments paid counts whole ones only (LED-359)', () => {
  assert.equal(paidInstallments(purchase({ opening_paid_amount: 100 }), []), 1)
  assert.equal(paidInstallments(purchase({ opening_paid_amount: 100 }), [{ loan_purchase_id: 'p1', amount: 99.99 }]), 1)
  assert.equal(paidInstallments(purchase({ opening_paid_amount: 100 }), [{ loan_purchase_id: 'p1', amount: 200 }]), 3)
  assert.equal(payLater.reduce((sum, item) => sum + paidInstallments(item, []), 0), 99)
})

test('search finds a purchase by name or category (LED-359)', () => {
  const list = [purchase({ name: 'Sofa', category: { name: 'Housing & Rent' } }), purchase({ name: 'Tablet', category: null })]
  assert.deepEqual(names(matchPurchases(list, ' sof ')), ['Sofa'])
  assert.deepEqual(names(matchPurchases(list, 'HOUSING')), ['Sofa'])
  assert.deepEqual(names(matchPurchases(list, '')), ['Sofa', 'Tablet'])
  assert.deepEqual(matchPurchases(list, 'boat'), [])
})

test('one amount every month is said, not drawn; months that differ or are skipped are drawn (LED-368)', () => {
  const of = (...totals) => totals.map((total, index) => ({ month: `2026-${String(index + 1).padStart(2, '0')}`, total }))
  assert.equal(constantPayment(of(456, 456, 456)), 456)
  assert.equal(constantPayment(of(456, 456, 455.98)), 456, 'a rounding remainder in the last month')
  assert.equal(constantPayment(of(456, 456, 300)), null)
  assert.equal(constantPayment(of(300, 456, 456)), null, 'a part-paid first month')
  assert.equal(constantPayment([{ month: '2026-01', total: 90 }, { month: '2026-04', total: 90 }]), null, 'quarterly')
  assert.equal(constantPayment([]), 0)
})
