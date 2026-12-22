import { useLocation } from 'react-router-dom'
import { PAGE_ACTIONS_ID, PAGE_NOTE_ID, PAGE_TITLE_ID, resolveHeaderMeta } from '@/lib/pageChrome'
import { CycleStepper } from './CycleStepper'

// The page's title row. Reads only the route and the cycle, never page data,
// so it is interactive from the first frame.
export function PageHeader({ onOpenMonths }: { onOpenMonths: () => void }) {
  const { pathname, search } = useLocation()
  const { title, showStepper, titleIsHeading } = resolveHeaderMeta(pathname, search)
  return (
    <>
    {showStepper && (
      <CycleStepper variant="line" className="md:hidden" onOpenMonths={onOpenMonths} />
    )}
    {/* md:pr-1 matches the 4px scrollbar the page below it keeps room for. */}
    <div className="hidden md:block shrink-0 bg-background md:pr-1">
      <div className="page-shell flex min-h-19 items-center justify-between gap-4 pt-5 pb-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <div id={PAGE_TITLE_ID} className="min-w-0 empty:hidden">
              {titleIsHeading ? <h1 className="truncate text-xl">{title}</h1> : null}
            </div>
            <div id={PAGE_NOTE_ID} className="truncate text-meta text-muted-foreground empty:hidden" />
          </div>
          {showStepper && <CycleStepper variant="bar" />}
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
