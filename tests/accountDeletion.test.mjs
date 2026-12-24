import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { accountInUseMessage, deleteAccountNote } from '../src/lib/accountDeletion.ts'

test('the delete dialog says what happens to the account before it is pressed (LED-384)', () => {
  assert.equal(deleteAccountNote({ name: 'Cash', type: 'cash' }), `"Cash" leaves your accounts. An account with transactions can't be deleted.`)
  assert.equal(deleteAccountNote({ name: 'Car', type: 'loan' }), '"Car" leaves your accounts. Its transactions are kept.')
  assert.equal(deleteAccountNote(null), '')
})

test('a refused deletion counts the transactions in words that fit one or many', () => {
  assert.match(accountInUseMessage(1), /has 1 transaction\. Move or delete it /)
  assert.match(accountInUseMessage(20), /has 20 transactions\. Move or delete them /)
})

test('a refused deletion is shown in the dialog, not only logged', async () => {
  const page = await readFile(new URL('../src/pages/AccountsPage.tsx', import.meta.url), 'utf8')
  assert.match(page, /if \(failure\) setDeleteError\(/)
  assert.match(page, /<FormError error=\{deleteError\}/)
  assert.doesNotMatch(page, /console\.error\('Failed to delete account/)
})
