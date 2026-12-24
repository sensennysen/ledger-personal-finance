import type { AccountType } from '../types'

/** What the delete dialog says will happen. Only a loan can go while it has entries; it is archived with them. */
export function deleteAccountNote(account: { name: string; type: AccountType } | null): string {
  if (!account) return ''
  return account.type === 'loan'
    ? `"${account.name}" leaves your accounts. Its transactions are kept.`
    : `"${account.name}" leaves your accounts. An account with transactions can't be deleted.`
}

export function accountInUseMessage(count: number): string {
  return count === 1
    ? 'This account has 1 transaction. Move or delete it before deleting the account.'
    : `This account has ${count} transactions. Move or delete them before deleting the account.`
}
