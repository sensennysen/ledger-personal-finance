import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolveHeaderMeta } from '../src/lib/pageChrome.ts'

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')

test('Home, Activity and the account pages draw entries with one table (LED-367)', () => {
  for (const file of ['components/dashboard/DashboardRecentTransactionsCard.tsx', 'pages/TransactionsPage.tsx', 'pages/AccountTransactionsPage.tsx']) {
    assert.match(read(file), /<EntryTable\b/, file)
  }
})

test('compact rows without daily lines are the default list (LED-367)', async () => {
  const { DEFAULT_PREFERENCES } = await import('../src/lib/preferences.ts')
  assert.equal(DEFAULT_PREFERENCES.txDensity, 'compact')
  assert.equal(DEFAULT_PREFERENCES.txView, 'flat')
})

test('lists that ignore the cycle hide its stepper, and a filter in effect can be removed (LED-367)', () => {
  assert.equal(resolveHeaderMeta('/transactions').showStepper, true)
  assert.equal(resolveHeaderMeta('/transactions', '?recurring=1').showStepper, false)
  assert.equal(resolveHeaderMeta('/transactions', '?review=needed').showStepper, false)
  assert.match(read('components/transactions/ActivityFilters.tsx'), /Remove the \$\{label\} filter/)
})

test('an account page goes back to Accounts (LED-368)', () => {
  assert.deepEqual(resolveHeaderMeta('/accounts/abc').back, { to: '/accounts', label: 'Accounts' })
  assert.equal(resolveHeaderMeta('/accounts').back, undefined)
})
