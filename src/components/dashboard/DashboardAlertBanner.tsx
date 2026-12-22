import { Receipt, TriangleAlert, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { SpendingAlert } from '@/hooks/useSpendingAlerts'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** One banner at a time (LED-365): the most serious first, amber near a limit and red only over it. */
export function DashboardAlertBanner({
  alerts,
  onDismiss,
  className,
  style,
}: {
  alerts: SpendingAlert[]
  onDismiss: (id: string) => void
  className?: string
  style?: React.CSSProperties
}) {
  const alert = alerts[0]
  if (!alert) return null
  const more = alerts.length - 1
  const large = alert.type === 'large_transaction'
  const Icon = large ? Receipt : TriangleAlert
  return (
    <div
      role="status"
      style={style}
      className={cn(
        'flex min-h-12 items-center gap-3 rounded-lg py-1.5 pr-1.5 pl-4',
        alert.type === 'budget_exceeded' ? 'bg-expense-container' : 'bg-warning-container',
        className,
      )}
    >
      <Icon className={cn('size-4 shrink-0', alert.type === 'budget_exceeded' ? 'text-expense' : 'text-warning')} aria-hidden />
      <p className="min-w-0 flex-1 py-1">
        <span className="font-medium max-md:block">{alert.title}<span className="max-md:hidden">.</span></span>{' '}
        <span className="max-md:text-meta">{alert.detail}</span>
        {more > 0 && <span className="text-meta">, and {more} more</span>}
      </p>
      <Link
        to={large ? '/transactions' : '/budgets'}
        className="rounded-sm px-2 text-meta font-medium whitespace-nowrap underline underline-offset-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring max-md:hidden"
      >
        {large ? 'View activity' : 'View budget'}
      </Link>
      <Button variant="ghost" size="icon" className="shrink-0 text-foreground hover:bg-foreground/8" aria-label="Dismiss warning" onClick={() => onDismiss(alert.id)}>
        <X />
      </Button>
    </div>
  )
}
