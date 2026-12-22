import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildAccountsOverview, formatShare, loanProgress, summarizeBalances } from '../src/lib/accountsOverview.ts'
import { balanceEffects } from '../src/lib/runningBalance.ts'

const acct = (over) => ({
  id: over.name, name: over.name, type: 'checking', currency: 'USD', balance: 0, color: '#000',
  credit_limit: null, statement_day: null, due_day: null, statement_balance: null, statement_paid_amount: null,
  ...over,
})
const purchase = (over) => ({
  id: 'p1', account_id: 'Car', name: 'Car', term_months: 4, monthly_installment: 100, total_payable: 400,
  opening_paid_amount: 0, first_due_date: '2026-09-15', ...over,
})
const today = new Date(2026, 8, 10) // Sep 10

test('asset shares are of the base-currency total; other currencies are excluded', () => {
  const o = buildAccountsOverview([
    acct({ name: 'Brokerage', balance: 750 }),
    acct({ name: 'Checking', balance: 248 }),
    acct({ name: 'Wallet', balance: 2 }),
    acct({ name: 'Travel', balance: 1850, currency: 'EUR' }),
  ], 'USD', undefined, today)
  assert.equal(o.totals.assets, 1000)
  assert.deepEqual(o.assets.map((r) => r.sharePct), [75, 24.8, 0.2, null])
  assert.equal(o.assets[3].excluded, true)
  assert.deepEqual(o.excludedCurrencies, ['EUR'])
  assert.equal(formatShare(0.2), '<1%')
  assert.equal(formatShare(24.8), '25%')
})

test('liabilities and net worth skip excluded accounts', () => {
  const o = buildAccountsOverview([
    acct({ name: 'Checking', balance: 5000 }),
    acct({ name: 'Visa', type: 'credit_card', balance: -1240, credit_limit: 4000 }),
    acct({ name: 'Euro card', type: 'credit_card', balance: -300, currency: 'EUR' }),
  ], 'USD', undefined, today)
  assert.equal(o.totals.liabilities, 1240)
  assert.equal(o.totals.netWorth, 3760)
  assert.equal(o.liabilities[0].utilizationPct, 31)
  assert.equal(o.liabilities[1].excluded, true)
})

test('a loan expense immediately increases liabilities and a repayment reduces them', () => {
  let accounts = [
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Loan', type: 'loan' }),
  ]
  const types = new Map(accounts.map(({ id, type }) => [id, type]))
  const apply = (accountId, amount, destination = null) => {
    const changes = new Map(balanceEffects({
      type: 'expense', account_id: accountId, to_account_id: destination, amount, exchange_rate: 1, transfer_fee: null,
    }, types))
    accounts = accounts.map((account) => ({ ...account, balance: account.balance + (changes.get(account.id) ?? 0) }))
  }
  const checkTotals = (assets, liabilities, netWorth) => {
    const summary = summarizeBalances(accounts, 'USD')
    assert.equal(summary.totalAssets, assets)
    assert.equal(summary.totalCreditCardDebt, 0)
    assert.equal(summary.totalLiabilities, liabilities)
    assert.equal(summary.netWorth, netWorth)
    assert.deepEqual(buildAccountsOverview(accounts, 'USD').totals, { assets, liabilities, netWorth })
  }

  checkTotals(1000, 0, 1000)
  apply('Loan', 300)
  checkTotals(1000, 300, 700)
  apply('Checking', 100, 'Loan')
  checkTotals(900, 200, 700)
  apply('Checking', 200, 'Loan')
  checkTotals(700, 0, 700)
})

test('each liability carries its next payment: the unpaid statement, or the next installment (LED-366)', () => {
  const o = buildAccountsOverview([
    acct({ name: 'Visa', type: 'credit_card', balance: -1240, due_day: 1, statement_balance: 1000, statement_paid_amount: 200 }),
    acct({ name: 'Paid card', type: 'credit_card', balance: 0, due_day: 12 }),
    acct({ name: 'Car', type: 'loan', balance: -400 }),
  ], 'USD', { purchases: [purchase({})], allocations: [] }, today)
  assert.deepEqual(o.liabilities.map((row) => [row.account.name, row.nextPayment?.amount, row.nextPayment?.days]), [
    ['Visa', 800, 21],
    ['Paid card', undefined, undefined],
    ['Car', 100, 5],
  ])
  assert.match(o.liabilities[0].nextPayment.date, /-01$/)
})

test('loan progress counts paid installments across purchases', () => {
  const p = loanProgress([purchase({ opening_paid_amount: 150 })], [{ loan_purchase_id: 'p1', amount: 50 }])
  assert.equal(p.paidInstallments, 2)
  assert.equal(p.totalInstallments, 4)
  assert.equal(p.pct, 50)
  assert.equal(loanProgress([], []), null)
})

test('summarizeBalances counts only the base currency and names what it left out', () => {
  const s = summarizeBalances([
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Card', type: 'credit_card', balance: -300, credit_limit: 2000 }),
    acct({ name: 'Travel', balance: 1850, currency: 'EUR' }),
    acct({ name: 'Yen', balance: 90000, currency: 'JPY' }),
    acct({ name: 'Travel 2', balance: 10, currency: 'EUR' }),
  ], 'USD')
  assert.equal(s.netWorth, 700)
  assert.equal(s.totalAssets, 1000)
  assert.equal(s.totalCreditCardDebt, 300)
  assert.deepEqual(s.excludedCurrencies, ['EUR', 'JPY'])
})

test('summarizeBalances with one currency excludes nothing', () => {
  const s = summarizeBalances([acct({ name: 'A', balance: 5 }), acct({ name: 'B', balance: -2 })], 'USD')
  assert.equal(s.netWorth, 3)
  assert.deepEqual(s.excludedCurrencies, [])
})

test('an overdrawn asset lowers net worth, and Accounts agrees with Home and Reports', () => {
  const accounts = [
    acct({ name: 'Checking', balance: -50 }),
    acct({ name: 'Savings', balance: 200 }),
    acct({ name: 'Car loan', type: 'loan', balance: -120 }),
    acct({ name: 'Travel', balance: 999, currency: 'EUR' }),
  ]
  const summary = summarizeBalances(accounts, 'USD')
  const overview = buildAccountsOverview(accounts, 'USD', undefined, today)
  assert.equal(summary.totalAssets, 150)
  assert.equal(summary.totalAssets, overview.totals.assets)
  assert.equal(summary.netWorth, 30)
  assert.equal(overview.totals.netWorth, summary.netWorth)
  assert.deepEqual(overview.excludedCurrencies, summary.excludedCurrencies)
})

test('an overdrawn asset: the Assets tile is the real sum and still equals Assets - Liabilities = Net Worth (LED-172)', () => {
  const accounts = [
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Cash Wallet', balance: -200 }),
    acct({ name: 'Visa', type: 'credit_card', balance: -300, credit_limit: 1000 }),
  ]
  const o = buildAccountsOverview(accounts, 'USD', undefined, today)
  assert.equal(o.totals.assets, 800)
  assert.equal(o.totals.liabilities, 300)
  assert.equal(o.totals.assets - o.totals.liabilities, o.totals.netWorth)
  // The overdrawn row's share stays 0%, and the positive rows still sum their shares to 100%.
  const wallet = o.assets.find((r) => r.account.name === 'Cash Wallet')
  assert.equal(wallet.sharePct, 0)
  const positiveShareSum = o.assets.filter((r) => r.sharePct !== null && r.sharePct > 0).reduce((sum, r) => sum + r.sharePct, 0)
  assert.equal(positiveShareSum, 100)
})

test('net worth is rounded to cents', () => {
  const s = summarizeBalances([acct({ name: 'A', balance: 0.1 }), acct({ name: 'B', balance: 0.2 })], 'USD')
  assert.equal(s.netWorth, 0.3)
})

test('the caller decides which accounts count: inactive ones left out do not appear', () => {
  const active = [acct({ name: 'A', balance: 10 })]
  const withInactive = [...active, acct({ name: 'Old', balance: 500, is_active: false })]
  assert.equal(summarizeBalances(active, 'USD').netWorth, 10)
  assert.equal(summarizeBalances(withInactive.filter((a) => a.is_active !== false), 'USD').netWorth, 10)
})

// ── With exchange rates (LED-136) ───────────────────────────
// 1 EUR = 1.1 USD; JPY has no rate.
const eurToUsd = (amount, from) => (from === 'EUR' ? amount * 1.1 : null)

test('a converted account counts in every total, Accounts, Home and Reports alike', () => {
  const accounts = [
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Travel', balance: 1000, currency: 'EUR' }),
    acct({ name: 'Euro card', type: 'credit_card', balance: -200, currency: 'EUR' }),
  ]
  const o = buildAccountsOverview(accounts, 'USD', undefined, today, eurToUsd)
  assert.equal(o.totals.assets, 2100)
  assert.equal(o.totals.liabilities, 220)
  assert.equal(o.totals.netWorth, 1880)
  assert.deepEqual(o.excludedCurrencies, [])
  assert.deepEqual(o.convertedCurrencies, ['EUR'])
  const home = summarizeBalances(accounts, 'USD', eurToUsd)
  assert.equal(home.netWorth, o.totals.netWorth)
  assert.equal(home.totalAssets, 2100)
  assert.equal(home.totalCreditCardDebt, 220)
})

test('rows keep their own balance and gain the converted one; shares use converted values', () => {
  const o = buildAccountsOverview([
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Travel', balance: 1000, currency: 'EUR' }),
  ], 'USD', undefined, today, eurToUsd)
  assert.deepEqual(o.assets.map((r) => [r.balance, r.converted, r.excluded]), [[1000, null, false], [1000, 1100, false]])
  assert.deepEqual(o.assets.map((r) => Math.round(r.sharePct)), [48, 52])
})

test('a currency with no rate is still left out and named, next to one that converted', () => {
  const accounts = [
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Travel', balance: 1000, currency: 'EUR' }),
    acct({ name: 'Tokyo', balance: 90000, currency: 'JPY' }),
  ]
  const o = buildAccountsOverview(accounts, 'USD', undefined, today, eurToUsd)
  assert.deepEqual(o.excludedCurrencies, ['JPY'])
  assert.deepEqual(o.convertedCurrencies, ['EUR'])
  assert.equal(o.assets[2].excluded, true)
  assert.equal(o.assets[2].converted, null)
  assert.equal(o.totals.netWorth, 2100)
  const home = summarizeBalances(accounts, 'USD', eurToUsd)
  assert.deepEqual(home.excludedCurrencies, ['JPY'])
  assert.equal(home.netWorth, 2100)
})

test('without a converter nothing changes: other currencies stay out', () => {
  const o = buildAccountsOverview([acct({ name: 'Travel', balance: 1000, currency: 'EUR' })], 'USD', undefined, today)
  assert.deepEqual(o.excludedCurrencies, ['EUR'])
  assert.deepEqual(o.convertedCurrencies, [])
  assert.equal(o.totals.assets, 0)
})

test('a converted loan and a card both count toward total liabilities in the base currency', () => {
  const accounts = [
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Euro loan', type: 'loan', balance: -400, currency: 'EUR' }),
    acct({ name: 'Card', type: 'credit_card', balance: -60 }),
    acct({ name: 'Yen loan', type: 'loan', balance: -10000, currency: 'JPY' }),
  ]
  const o = buildAccountsOverview(accounts, 'USD', undefined, today, eurToUsd)
  assert.equal(o.liabilities[0].owed, 400)
  assert.equal(o.liabilities[0].convertedOwed, 440)
  assert.equal(o.liabilities[2].excluded, true)
  assert.equal(o.totals.liabilities, 500)
  const summary = summarizeBalances(accounts, 'USD', eurToUsd)
  assert.equal(summary.totalLoanDebt, 440)
  assert.equal(summary.totalLiabilities, o.totals.liabilities)
})

test('credit balances contribute to assets while other loan debt remains a liability', () => {
  const accounts = [
    acct({ name: 'Checking', balance: 1000 }),
    acct({ name: 'Overpaid loan', type: 'loan', balance: 25 }),
    acct({ name: 'Card in credit', type: 'credit_card', balance: 15 }),
    acct({ name: 'Outstanding loan', type: 'loan', balance: -100 }),
  ]
  const summary = summarizeBalances(accounts, 'USD')
  assert.equal(summary.totalLoanDebt, 100)
  assert.equal(summary.totalLiabilities, 100)
  assert.deepEqual(buildAccountsOverview(accounts, 'USD').totals, { assets: 1040, liabilities: 100, netWorth: 940 })
})
