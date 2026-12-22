import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formatLoanDue } from '../src/lib/loans.ts'
import { formatMonthYear } from '../src/lib/loanOverview.ts'

// The Loan page redesign (epic 26). Behavior lives in src/lib; these scans hold the page's shape.
const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')
const page = read('pages/AccountTransactionsPage.tsx')
const loan = (over) => ({ type: 'loan', loan_pay_period: null, loan_due_days: null, loan_due_weekday: null, ...over })

test('the header says when the loan is due in plain words (LED-356)', () => {
  assert.equal(formatLoanDue(loan({})), null)
  assert.equal(formatLoanDue(loan({ type: 'checking', loan_pay_period: 'monthly', loan_due_days: [5] })), null)
  assert.equal(formatLoanDue(loan({ loan_pay_period: 'monthly', loan_due_days: [5] })), 'due on the 5th of each month')
  assert.equal(formatLoanDue(loan({ loan_pay_period: 'monthly' })), 'due every month')
  assert.equal(formatLoanDue(loan({ loan_pay_period: 'twice_monthly', loan_due_days: [1, 22] })), 'due on the 1st and 22nd of each month')
  assert.equal(formatLoanDue(loan({ loan_pay_period: 'weekly', loan_due_weekday: 5 })), 'due every Friday')
  assert.equal(formatLoanDue(loan({ loan_pay_period: 'daily' })), 'due every day')
  assert.equal(formatLoanDue(loan({ loan_pay_period: 'quarterly', loan_due_days: [13] })), 'due every quarter on the 13th')
  assert.equal(formatLoanDue(loan({ loan_pay_period: 'yearly' })), 'due every year')
})

test('months read as "Feb 2028" (LED-356)', () => {
  assert.equal(formatMonthYear('2028-02'), 'Feb 2028')
  assert.equal(formatMonthYear('2027-01-05'), 'Jan 2027')
})

test('a loan has two sections, Overview first (LED-356)', () => {
  assert.match(page, /useState<'overview' \| 'activity'>\('overview'\)/)
  assert.doesNotMatch(page, /Make payment/)
})

test('a failed purchases read shows no repaid share and no debt-free month (LED-356)', () => {
  const band = read('components/accounts/LoanSummaryBand.tsx')
  assert.match(page, /const loanLoadState = resolveLoadState\(/)
  assert.match(band, /const unread = state === 'error'/)
  assert.match(band, /Couldn't load your purchases/)
})

test('a loan has one way to pay: the Due card (LED-357)', () => {
  assert.equal((page.match(/onPay=\{openLoanPayment\}/g) ?? []).length, 1)
  assert.equal((page.match(/openLoanPayment/g) ?? []).length, 2)
  assert.doesNotMatch(read('components/accounts/LoanPurchaseTracker.tsx'), /Record this payment|onRecordPayment/)
})

test('purchases are a table: no 0% rate, named row actions, its own search-empty line (LED-359)', () => {
  const table = read('components/accounts/LoanPurchaseTable.tsx')
  assert.match(table, /monthly_interest_rate > 0 \?/)
  assert.match(table, /Actions for \{purchase\.name\}/)
  assert.match(table, /purchase matches “/)
  assert.doesNotMatch(read('components/accounts/LoanPurchaseTracker.tsx'), /% monthly|imported paid/)
})

test('the imported share lives in the purchase sheet, not the list (LED-360)', () => {
  assert.match(read('components/accounts/LoanPurchaseDetail.tsx'), /Imported as already paid/)
  assert.doesNotMatch(read('components/accounts/LoanPurchaseTable.tsx'), /splitPurchaseProgress/)
  assert.doesNotMatch(read('components/accounts/LoanPurchaseTracker.tsx'), /Imported as already paid/)
})

test('payment splits sit on the Activity rows; the old schedule and splits cards are gone (LED-361)', () => {
  assert.match(page, /covers=\{paymentSplits\.get\(tx\.id\)\}/)
  assert.doesNotMatch(read('components/accounts/LoanPurchaseTracker.tsx'), /Payment schedule|Recent payment splits/)
})
