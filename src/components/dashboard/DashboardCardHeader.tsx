import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** A Home card's title row: the name, one quiet line under it, and at most one link. */
export function DashboardCardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex min-h-7 min-w-0 items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-title font-medium">{title}</h2>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export function CardLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="-my-2 inline-flex min-h-11 items-center rounded-sm text-meta font-medium whitespace-nowrap text-primary hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring md:min-h-9"
    >
      {children}
    </Link>
  )
}
