import { IconTile } from '@/components/ui/category-icon'
import { ACCOUNT_ICONS } from '@/constants/accounts'
import type { Account } from '@/types'

/** An account's icon in the color its owner picked, which is how people tell their accounts apart. */
export function AccountTile({ account, className }: { account: Pick<Account, 'type' | 'color'>; className?: string }) {
  const Icon = ACCOUNT_ICONS[account.type]
  return <IconTile color={account.color} className={className}><Icon /></IconTile>
}
