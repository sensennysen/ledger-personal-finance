import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildUpcomingLoanBills, payNowDate } from '../src/lib/loanInstallments.ts'

const account = (over) => ({
  id: 'phoneLoan', name: 'Phone Loan', type: 'loan', currency: 'USD', color: '#000', icon: null,
  loan_pay_period: null, loan_due_days: null, loan_due_weekday: null,
  ...over,
})
const purchase = (over) => ({
  id: 'p1', account_id: 'phoneLoan', name: 'Purchase', term_months: 1, monthly_installment: 100,
  total_payable: 100, opening_paid_amount: 0, first_due_date: '2026-09-15',
  ...over,
})

// "Today" is Sep 26: the overdue purchase's Sep 15 installment is 11 days overdue, and the
// Sofa purchase's installment is due in 4 days (Sep 30), the last day of the cycle.
const today = new Date(2026, 8, 26)
const cycleStart = new Date(2026, 8, 1)
const cycleEnd = new Date(2026, 8, 30)

test('Pay now always prefills what the repayment form will show as due, on every bill for the account (LED-173)', () => {
  const purchases = [
    purchase({ id: 'phone', name: 'Phone', monthly_installment: 250, total_payable: 250, first_due_date: '2026-09-15' }),
    purchase({ id: 'sofa', name: 'Sofa', monthly_installment: 100, total_payable: 100, first_due_date: '2026-09-30' }),
  ]
  const bills = buildUpcomingLoanBills([account()], purchases, [], cycleStart, cycleEnd, true, today)

  // The account's true next deadline is the overdue $250 installment (the same one
  // RepaymentAssist/Accounts' Coming up would show), so every bill's Pay now agrees with it.
  for (const bill of bills) {
    assert.deepEqual(bill.payment, { accountId: 'phoneLoan', amount: 250, date: '2026-09-26' })
  }
})

test('a loan with a pay period (one deadline across every purchase) also keeps an overdue deadline', () => {
  const purchases = [purchase({ id: 'p1', monthly_installment: 250, total_payable: 250, first_due_date: '2026-09-15' })]
  const bills = buildUpcomingLoanBills(
    [account({ loan_pay_period: 'monthly' })],
    purchases,
    [],
    cycleStart,
    cycleEnd,
    true,
    today,
  )
  assert.equal(bills.length, 1)
  assert.equal(bills[0].amount, 250)
  assert.equal(bills[0].daysUntil, -11)
  assert.deepEqual(bills[0].payment, { accountId: 'phoneLoan', amount: 250, date: '2026-09-26' })
})

// LED-195: the payment's date decides its split, so a bill past due opens on today.
test('payNowDate opens a past bill on today and keeps a bill that is not yet due', () => {
  assert.equal(payNowDate('2026-09-15', today), '2026-09-26') // overdue
  assert.equal(payNowDate('2026-09-26', today), '2026-09-26') // due today
  assert.equal(payNowDate('2026-09-30', today), '2026-09-30') // future keeps its due date
})

test('a future bill keeps its due date in Pay now (LED-195)', () => {
  const purchases = [purchase({ id: 'sofa', name: 'Sofa', monthly_installment: 100, total_payable: 100, first_due_date: '2026-09-30' })]
  const [bill] = buildUpcomingLoanBills([account()], purchases, [], cycleStart, cycleEnd, true, today)
  assert.deepEqual(bill.payment, { accountId: 'phoneLoan', amount: 100, date: '2026-09-30' })
})

// LED-292: an installment overdue from an earlier cycle is the bill in the current cycle, shown overdue,
// and Pay now opens on today. "Today" is Oct 6 in the Oct cycle; the Sep 15 installment is 21 days late.
const octToday = new Date(2026, 9, 6)
const octStart = new Date(2026, 9, 1)
const octEnd = new Date(2026, 9, 31)
const twoInstallments = () => [purchase({ id: 'civic', name: 'Civic', term_months: 2, monthly_installment: 456, total_payable: 912, first_due_date: '2026-09-15' })]

test('a purchase overdue from an earlier cycle is billed overdue and Pay now opens on today (LED-292)', () => {
  const [bill] = buildUpcomingLoanBills([account()], twoInstallments(), [], octStart, octEnd, true, octToday)
  assert.equal(bill.nextDue.getDate(), 15)
  assert.equal(bill.nextDue.getMonth(), 8)
  assert.equal(bill.daysUntil, -21)
  assert.deepEqual(bill.payment, { accountId: 'phoneLoan', amount: 456, date: '2026-10-06' })
})

test('a pay-period loan overdue from an earlier cycle is billed overdue and Pay now opens on today (LED-292)', () => {
  const [bill] = buildUpcomingLoanBills([account({ loan_pay_period: 'monthly' })], twoInstallments(), [], octStart, octEnd, true, octToday)
  assert.equal(bill.daysUntil, -21)
  assert.deepEqual(bill.payment, { accountId: 'phoneLoan', amount: 456, date: '2026-10-06' })
})
