import { useState, type ReactElement, type ReactNode } from 'react'
import { Bookmark, ReceiptText, Zap } from 'lucide-react'
import { IconTile } from '@/components/ui/category-icon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
}

interface MenuRow {
  key: string
  label: string
  note?: string
  icon: ReactNode
  shortcut?: string
  run: () => void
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
}: TransactionKindMenuProps) {
  // One list of groups feeds both surfaces: the dropdown from md up, a bottom sheet
  // below it (LED-109). Same breakpoint as AppLayout's `mobile`.
  const compact = useMediaQuery('(max-width: 767px)')
  const [open, setOpen] = useState(false)
  const items = useKindMenuItems({ showLoanRepayment, showCardPayment, open })
  const kindRows = (group: 'primary' | 'liabilities'): MenuRow[] =>
    items.filter((item) => item.group === group).map((item) => {
      const { icon: Icon } = KIND_VISUALS[item.kind]
      return { key: item.kind, label: item.label, note: item.description, icon: <Icon />, shortcut: item.shortcut, run: () => onSelect(item.kind) }
    })
  // The kinds most entries are, then the quicker ways in, then paying a debt (LED-377).
  const groups: MenuRow[][] = [
    kindRows('primary'),
    [
      ...(onQuickLog ? [{ key: 'quick-log', label: 'Quick Log', note: 'Type it as a sentence', icon: <Zap />, run: onQuickLog }] : []),
      ...(onCaptureReceipt ? [{ key: 'receipt', label: 'Capture receipt', icon: <ReceiptText />, run: onCaptureReceipt }] : []),
      ...(onTemplates ? [{ key: 'template', label: 'Use a template', icon: <Bookmark />, run: onTemplates }] : []),
    ],
    kindRows('liabilities'),
  ].filter((group) => group.length > 0)

  const content = (row: MenuRow) => (
    <>
      <IconTile>{row.icon}</IconTile>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{row.label}</span>
        {row.note && <span className="block truncate text-meta text-muted-foreground">{row.note}</span>}
      </span>
    </>
  )

  if (compact) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger render={trigger} />
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-2xl pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetTitle className="px-4 pt-4 pb-2">Add transaction</SheetTitle>
          {groups.map((group, index) => (
            <div key={group[0].key} className={index > 0 ? 'mt-2 border-t border-border pt-2' : undefined}>
              {group.map((row) => (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    row.run()
                  }}
                  className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left outline-none focus-visible:bg-muted active:bg-muted"
                >
                  {content(row)}
                </button>
              ))}
            </div>
          ))}
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger render={trigger} />
      <DropdownMenuContent
        align={align}
        side={side}
        className="w-80 p-2"
        // The letter selects the item and opens the dialog; base-ui typeahead
        // alone would only move focus to a label that starts with it.
        onKeyDown={(event) => {
          if (event.metaKey || event.ctrlKey || event.altKey) return
          const kind = kindForShortcut(event.key)
          if (!kind || !items.some((item) => item.kind === kind)) return
          event.preventDefault()
          setOpen(false)
          onSelect(kind)
        }}
      >
        {groups.flatMap((group, index) => [
          ...(index > 0 ? [<DropdownMenuSeparator key={`line-${group[0].key}`} className="mx-3 my-2" />] : []),
          ...group.map((row) => (
            <DropdownMenuItem key={row.key} onClick={() => row.run()} className="min-h-12 gap-3 px-3">
              {content(row)}
              {row.shortcut && <DropdownMenuShortcut>{row.shortcut}</DropdownMenuShortcut>}
            </DropdownMenuItem>
          )),
        ])}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
