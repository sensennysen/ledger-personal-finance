import { Search } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import type { AppLayoutContext } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'

// An unknown signed-in route (a stale bookmark, a mistyped URL) gets a page with
// a way back instead of a blank screen (QA-003). The shell shows the title.
export default function NotFoundPage() {
  const { openSearch } = useOutletContext<AppLayoutContext>()
  return (
    <div className="page-shell space-y-4 py-2">
      <p className="max-w-120 text-base text-ink-2">
        This address does not match any page in Ledger. The page may have moved, or the link may be cut short.
      </p>
      <div className="flex gap-2">
        <Link to="/" className={buttonVariants()}>Go to Home</Link>
        <Button variant="outline" onClick={openSearch}><Search />Search</Button>
      </div>
    </div>
  )
}
