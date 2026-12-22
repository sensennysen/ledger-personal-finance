import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { formatNet } from '@/lib/formatNet'
import { monthName, type MonthNet } from '@/lib/monthJump'
import { cn } from '@/lib/utils'

function MonthList({
  months,
  activeKey,
  onPick,
}: {
  months: MonthNet[]
  activeKey: string | null
  onPick: (key: string) => void
}) {
  return (
    <ul className="divide-y divide-border">
      {months.map((month) => {
        const active = month.key === activeKey
        return (
          <li key={month.key}>
            <button
              type="button"
              onClick={() => onPick(month.key)}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition-colors',
                active ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground hover:bg-muted',
              )}
            >
              <span className={cn('shrink-0 whitespace-nowrap', !active && 'text-foreground/80')}>{monthName(month.key)}</span>
              <span className="money text-right">{month.count === 0 ? '—' : formatNet(month.net)}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Every cycle with its net, opened from the cycle's dates (M-04): from below on phones, from the side on desktop. */
export function MonthJumpSheet({
  open,
  onOpenChange,
  months,
  activeKey,
  onPick,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  months: MonthNet[]
  activeKey: string | null
  onPick: (key: string) => void
}) {
  const phone = useMediaQuery('(max-width: 767px)')
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={phone ? 'bottom' : 'right'} className={phone ? 'max-h-[80dvh] pb-[env(safe-area-inset-bottom)]' : 'w-80 sm:max-w-80'}>
        <SheetHeader>
          <SheetTitle>Jump to month</SheetTitle>
          <SheetDescription>Each month with its net.</SheetDescription>
        </SheetHeader>
        <div className="overflow-y-auto border-t border-border">
          <MonthList
            months={months}
            activeKey={activeKey}
            onPick={(key) => {
              onOpenChange(false)
              onPick(key)
            }}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}

