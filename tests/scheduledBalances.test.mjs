import { test } from 'node:test'
import assert from 'node:assert/strict'
import { balancesAsOfToday } from '../src/lib/scheduledBalances.ts'

test('the balance as of today is the balance without what is scheduled', () => {
  const accounts = [{ id: 'bank', type: 'checking', currency: 'USD', balance: 900 }, { id: 'savings', type: 'savings', currency: 'USD', balance: 100.1 }]
  assert.deepEqual(balancesAsOfToday(accounts, new Map([['bank', -100]])).map((account) => account.balance), [1000, 100.1])
})
