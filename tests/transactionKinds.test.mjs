import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ENTRY_DIALOG_CLASS, inferTransactionKind, TRANSACTION_KIND_DIALOG_TITLES } from '../src/components/transactions/transactionKinds.ts'

test('expense into a credit card is a card payment', () => {
  assert.equal(inferTransactionKind('expense', 'acc-1', 'credit_card'), 'card-payment')
})

test('expense into a loan is a loan repayment', () => {
  assert.equal(inferTransactionKind('expense', 'acc-1', 'loan'), 'loan-repayment')
})

test('expense with a target of unknown type keeps the loan-repayment reading', () => {
  assert.equal(inferTransactionKind('expense', 'acc-1'), 'loan-repayment')
  assert.equal(inferTransactionKind('expense', 'acc-1', null), 'loan-repayment')
})

test('plain kinds pass through', () => {
  assert.equal(inferTransactionKind('expense'), 'expense')
  assert.equal(inferTransactionKind('expense', null, 'credit_card'), 'expense')
  assert.equal(inferTransactionKind('income'), 'income')
  assert.equal(inferTransactionKind('transfer', 'acc-1', 'credit_card'), 'transfer')
  assert.equal(inferTransactionKind(undefined), 'expense')
})

test('a new transaction dialog has one title, its switch says the kind, and a payment is titled by what it pays (LED-376)', () => {
  assert.equal(TRANSACTION_KIND_DIALOG_TITLES.expense, 'New transaction')
  assert.equal(TRANSACTION_KIND_DIALOG_TITLES.income, 'New transaction')
  assert.equal(TRANSACTION_KIND_DIALOG_TITLES.transfer, 'New transaction')
  assert.equal(TRANSACTION_KIND_DIALOG_TITLES['loan-repayment'], 'Record loan repayment')
  assert.equal(TRANSACTION_KIND_DIALOG_TITLES['card-payment'], 'Record card payment')
})

test('the entry dialog fills a phone and keeps its title and foot in view (LED-376)', () => {
  const classes = ENTRY_DIALOG_CLASS.split(' ')
  for (const name of ['flex-col', 'overflow-hidden', 'max-md:w-screen', 'max-md:h-[var(--vv-height,100dvh)]']) assert.ok(classes.includes(name), name)
})

test('every entry dialog takes the shared shape', async () => {
  const { readFileSync } = await import('node:fs')
  for (const file of ['components/layout/AppLayout.tsx', 'pages/TransactionsPage.tsx', 'pages/AccountTransactionsPage.tsx']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
    assert.match(source, /ENTRY_DIALOG_CLASS/, file)
  }
})
