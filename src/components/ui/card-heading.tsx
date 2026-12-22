import type { ReactNode } from 'react'

/** A card's title, one quiet line under it, and what it offers on the right. */
export function CardHeading({ title, note, children, className = '' }: { title: string; note?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex min-h-7 min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-title font-medium">{title}</h2>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      {children}
    </div>
  )
}
