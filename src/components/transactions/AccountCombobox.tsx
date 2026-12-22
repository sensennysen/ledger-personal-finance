import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { ACCOUNT_ICONS } from '@/constants/accounts'
import { ACCOUNT_TYPE_LABELS, type Account, type AccountType } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { compareAccountsForPicker, pickerGroupOrder } from '@/lib/accountDefault'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { IconTile } from '@/components/ui/category-icon'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface AccountComboboxProps {
  accounts: Account[]
  value: string | null | undefined
  onValueChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  disabled?: boolean
  className?: string
  /** From FormControl: the field's id and ARIA land on the trigger (QA-002). */
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  'aria-labelledby'?: string
}

const defaultGroupOrder = Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]

export function AccountCombobox({
  accounts,
  value,
  onValueChange,
  placeholder = 'Select account',
  searchPlaceholder = 'Search accounts…',
  emptyMessage = 'No accounts match',
  disabled = false,
  className,
  ...control
}: AccountComboboxProps) {
  const { profile } = useAuth()
  const [open, setOpen] = useState(false)
  const selectedAccount = accounts.find((account) => account.id === value)

  const groupedAccounts = useMemo(() => {
    const groupOrder = pickerGroupOrder(profile?.account_group_order, defaultGroupOrder)

    return groupOrder
      .map((type) => ({
        type,
        accounts: accounts
          .filter((account) => account.type === type)
          .sort(compareAccountsForPicker),
      }))
      .filter((group) => group.accounts.length > 0)
  }, [accounts, profile?.account_group_order])

  // The currency tells accounts apart only when there is more than one.
  const mixedCurrencies = new Set(accounts.map((account) => account.currency)).size > 1

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            {...control}
            className={cn('h-11 w-full justify-between px-3 font-normal', !selectedAccount && 'text-muted-foreground', className)}
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{selectedAccount?.name ?? placeholder}</span>
          {selectedAccount && mixedCurrencies && <span className="shrink-0 text-xs text-muted-foreground">{selectedAccount.currency}</span>}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width) min-w-64 p-0">
        <Command>
          <CommandInput size="sm" placeholder={searchPlaceholder} autoFocus />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            {groupedAccounts.map((group) => (
              <CommandGroup key={group.type} heading={ACCOUNT_TYPE_LABELS[group.type]}>
                {group.accounts.map((account) => {
                  const Icon = ACCOUNT_ICONS[account.type]
                  const isSelected = account.id === value

                  return (
                    <CommandItem
                      key={account.id}
                      value={`${account.name} ${ACCOUNT_TYPE_LABELS[account.type]} ${account.currency} ${account.id}`}
                      data-checked={isSelected}
                      onSelect={() => {
                        onValueChange(account.id)
                        setOpen(false)
                      }}
                      className="py-2"
                    >
                      <IconTile><Icon className="size-4" /></IconTile>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{account.name}</span>
                        {mixedCurrencies && <span className="block text-xs text-muted-foreground">{account.currency}</span>}
                      </span>
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
