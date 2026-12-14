import type { ReactNode } from 'react'
import { Tag } from 'lucide-react'
import { cn } from '@/lib/utils'

// A category's emoji in one fixed 20px box, so every list lines up whatever the emoji's own width (LED-336).
// With no emoji it shows a line icon in the muted ink instead of a stand-in emoji.
export function CategoryIcon({ icon, fallback, className }: { icon?: string | null; fallback?: ReactNode; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('inline-flex size-5 shrink-0 items-center justify-center text-sm leading-none', className)}>
      {icon || fallback || <Tag className="size-4 text-muted-foreground" />}
    </span>
  )
}
