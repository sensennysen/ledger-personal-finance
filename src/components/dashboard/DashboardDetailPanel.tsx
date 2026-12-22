import type { ReactNode } from 'react'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'

/** What is behind one of Home's figures: from the right on a wide screen, from below on a phone. */
export function DashboardDetailPanel({ open, onClose, title, meta, figure, note, children }: {
  open: boolean
  onClose: () => void
  title: string
  meta?: ReactNode
  /** The total the rows add up to. */
  figure?: string
  note?: ReactNode
  children: ReactNode
}) {
  const phone = useMediaQuery('(max-width: 767px)')
  return (
    <Sheet open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <SheetContent
        side={phone ? 'bottom' : 'right'}
        className={cn(
          'gap-0 overflow-y-auto',
          phone ? 'max-h-[85dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]' : 'data-[side=right]:w-120 data-[side=right]:sm:max-w-120',
        )}
      >
        <SheetHeader className="px-4 pt-4 pr-12 pb-0 md:px-6">
          <SheetTitle>{title}</SheetTitle>
          {meta && <div className="text-meta text-muted-foreground">{meta}</div>}
        </SheetHeader>
        {figure && (
          <div className="px-4 pt-3 md:px-6">
            <p><span className="money money-display total-rule inline-block text-figure leading-9 font-medium">{figure}</span></p>
            {note && <div className="mt-2 text-meta text-ink-2">{note}</div>}
          </div>
        )}
        <div className="pt-4 pb-4">{children}</div>
      </SheetContent>
    </Sheet>
  )
}
