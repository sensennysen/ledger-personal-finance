import { cn } from '@/lib/utils'

export type MeterTone = 'fine' | 'near' | 'over'

const FILL: Record<MeterTone, string> = {
  fine: 'bg-primary',
  near: 'bg-gold',
  over: 'bg-expense',
}

/**
 * The one bar for "how much of a total": budgets, credit limits, goals and category shares (LED-364).
 * `mark` draws a tick at a point worth comparing with, such as how far through the cycle today is.
 */
export function Meter({
  value,
  label,
  tone = 'fine',
  mark,
  className,
}: {
  /** 0 to 100; anything outside is held to the ends. */
  value: number
  label: string
  tone?: MeterTone
  mark?: number | null
  className?: string
}) {
  const width = Math.min(100, Math.max(0, value))
  return (
    <div role="img" aria-label={label} className={cn('relative h-1.5 w-full rounded-full bg-track', className)}>
      <div
        className={cn('h-full rounded-full transition-[width] duration-(--dur-meter) ease-(--ease-out)', FILL[tone])}
        // A sliver still shows for a small share, and nothing for zero.
        style={{ width: width > 0 ? `max(${width}%, 4px)` : 0 }}
      />
      {mark != null && mark > 0 && mark < 100 && (
        <span aria-hidden className="absolute -inset-y-0.75 w-0.5 bg-foreground" style={{ left: `${mark}%` }} />
      )}
    </div>
  )
}
