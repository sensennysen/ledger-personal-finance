import { useState, type ReactElement } from 'react'
import { Bookmark, Check, ChevronRight, ReceiptText, Zap } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import type { TransactionKind } from '@/components/transactions/transactionKinds'
import { KIND_VISUALS } from '@/components/transactions/kindVisuals'
import { useKindMenuItems } from '@/hooks/useKindMenuItems'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { kindForShortcut } from '@/lib/kindMenu'
import { cn } from '@/lib/utils'

interface TransactionKindMenuProps {
  trigger: ReactElement
  onSelect: (kind: TransactionKind) => void
  onQuickLog?: () => void
  onCaptureReceipt?: () => void
  /** Opens the saved templates, where the page has them. */
  onTemplates?: () => void
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end'
  showLoanRepayment?: boolean
  showCardPayment?: boolean
  /** The kind the caller is already on (Change kind); it is marked in the list. */
  selectedKind?: TransactionKind
}

export function TransactionKindMenu({
  trigger,
  onSelect,
  onQuickLog,
  onCaptureReceipt,
  onTemplates,
  align = 'end',
  side = 'bottom',
  showLoanRepayment = true,
  showCardPayment = true,
  selectedKind,
}: TransactionKindMenuProps) {
  // One item list feeds both surfaces: the dropdown from md up, a bottom sheet
  // below it (LED-109). Same breakpoint as AppLayout's `mobile`.
  const compact = useMediaQuery('(max-width: 767px)')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const items = useKindMenuItems({ showLoanRepayment, showCardPayment })
  const primary = items.filter((item) => item.group === 'primary')
  const liabilities = items.filter((item) => item.group === 'liabilities')
  const quickActions = [
    { label: 'Quick Log', run: onQuickLog, Icon: Zap },
    { label: 'Capture receipt', run: onCaptureReceipt, Icon: ReceiptText },
    { label: 'Use a template', run: onTemplates, Icon: Bookmark },
  ]

  const renderItem = (item: (typeof items)[number]) => {
    const { icon: Icon, tile, color } = KIND_VISUALS[item.kind]
    const selected = item.kind === selectedKind
    return (
      <DropdownMenuItem
        key={item.kind}
        onClick={() => onSelect(item.kind)}
        aria-current={selected || undefined}
        className={cn('items-center gap-3 px-2 py-2', selected && 'bg-muted')}
      >
        <span className={`flex size-8 shrink-0 items-center justify-center rounded-md ${tile}`}>
          <Icon className={color} />
        </span>
        <span className="min-w-0">
          <span className="block font-medium leading-tight">{item.label}</span>
          {item.description && (
            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{item.description}</span>
          )}
        </span>
        {selected && <Check className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden />}
        {item.shortcut && <DropdownMenuShortcut className="tracking-normal">{item.shortcut}</DropdownMenuShortcut>}
      </DropdownMenuItem>
    )
  }

  if (compact) {
    const renderRow = (item: (typeof items)[number]) => {
      const { icon: Icon, tile, color } = KIND_VISUALS[item.kind]
      const selected = item.kind === selectedKind
      return (
        <button
          key={item.kind}
          type="button"
          aria-current={selected || undefined}
          onClick={() => {
            setSheetOpen(false)
            onSelect(item.kind)
          }}
          className={cn(
            'flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:bg-muted active:bg-muted',
            selected && 'bg-muted',
          )}
        >
          <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tile}`}>
            <Icon className={color} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium leading-tight">{item.label}</span>
            {item.description && (
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.description}</span>
            )}
          </span>
          {selected ? (
            <Check className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          ) : (
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          )}
        </button>
      )
    }
    return (
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetTrigger render={trigger} />
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-2xl pb-[env(safe-area-inset-bottom)]"
        >
          <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-border" aria-hidden />
          <SheetTitle className="px-4 pt-3 pb-2 text-lg">What would you like to record?</SheetTitle>
          {quickActions.map(({ label, run, Icon }) => run && (
            <button
              key={label}
              type="button"
              className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:bg-muted active:bg-muted"
              onClick={() => { setSheetOpen(false); run() }}
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0 flex-1 font-medium">{label}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          ))}
          <div>{primary.map(renderRow)}</div>
          {liabilities.length > 0 && (
            <>
              <div className="h-2 bg-background" aria-hidden />
              <div className="px-4 pt-3 pb-1 text-xs font-medium text-muted-foreground">
                Liabilities
              </div>
              <div>{liabilities.map(renderRow)}</div>
            </>
          )}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent
        align={align}
        side={side}
        className="w-80 p-1.5"
        // The letter selects the item and opens the dialog; base-ui typeahead
        // alone would only move focus to a label that starts with it.
        onKeyDown={(event) => {
          if (event.metaKey || event.ctrlKey || event.altKey) return
          const kind = kindForShortcut(event.key)
          if (!kind || !items.some((item) => item.kind === kind)) return
          event.preventDefault()
          setMenuOpen(false)
          onSelect(kind)
        }}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-1.5">What would you like to record?</DropdownMenuLabel>
          {quickActions.map(({ label, run, Icon }) => run && (
            <DropdownMenuItem key={label} onClick={run} className="items-center gap-3 px-2 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"><Icon aria-hidden /></span>
              <span className="font-medium">{label}</span>
            </DropdownMenuItem>
          ))}
          {primary.map(renderItem)}
        </DropdownMenuGroup>
        {liabilities.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="px-2 py-1.5">Liabilities</DropdownMenuLabel>
              {liabilities.map(renderItem)}
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
