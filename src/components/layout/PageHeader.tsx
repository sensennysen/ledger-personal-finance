import { ArrowLeft } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button-variants'
import { PAGE_ACTIONS_ID, PAGE_NOTE_ID, PAGE_SWITCH_ID, PAGE_TITLE_ID, resolveHeaderMeta } from '@/lib/pageChrome'
import { cn } from '@/lib/utils'
import { CycleStepper } from './CycleStepper'

// The page's title row. Reads only the route and the cycle, never page data,
// so it is interactive from the first frame.
export function PageHeader({ onOpenMonths, settingUp }: { onOpenMonths: () => void; settingUp: boolean }) {
  const { pathname, search } = useLocation()
  const { title, showStepper, titleIsHeading, back } = resolveHeaderMeta(pathname, search, { settingUp })
  return (
    <>
    {showStepper && (
      <CycleStepper variant="line" className="md:hidden" onOpenMonths={onOpenMonths} />
    )}
    {/* md:pr-1 matches the 4px scrollbar the page below it keeps room for. */}
    <div className="hidden md:block shrink-0 bg-background md:pr-1">
      <div className="page-shell flex min-h-19 items-center justify-between gap-4 pt-5 pb-5">
        <div className="flex min-w-0 items-center gap-3">
          {back && !back.phoneOnly && (
            <Link to={back.to} aria-label={`Back to ${back.label}`} className={cn(buttonVariants({ variant: 'outline', size: 'icon' }))}>
              <ArrowLeft />
            </Link>
          )}
          <div className="min-w-0">
            <div id={PAGE_TITLE_ID} className="min-w-0 empty:hidden">
              {titleIsHeading ? <h1 className="truncate text-xl">{title}</h1> : null}
            </div>
            <div id={PAGE_NOTE_ID} className="truncate text-meta text-muted-foreground empty:hidden" />
          </div>
          <div id={PAGE_SWITCH_ID} className="shrink-0 empty:hidden" />
          {showStepper && <CycleStepper variant="bar" onOpenMonths={onOpenMonths} />}
        </div>
        <div
          id={PAGE_ACTIONS_ID}
          className="flex shrink-0 items-center gap-2 empty:hidden"
        />
      </div>
    </div>
    </>
  )
}
