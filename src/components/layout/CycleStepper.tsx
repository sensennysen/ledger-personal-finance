import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useCycle } from '@/contexts/cycleState'
import { formatDateRange } from '@/lib/entryDate'
import { getCurrentCycleMonthKey, getCustomMonthRange } from '@/lib/utils'
import { Button } from '@/components/ui/button'

export function CycleStepper({
  className = '',
  variant,
  onOpenMonths,
}: {
  className?: string
  variant: 'bar' | 'line'
  /** line: tapping the dates opens the month sheet (M-04). */
  onOpenMonths?: () => void
}) {
  const { selectedMonth, setSelectedMonth, startDay } = useCycle()
  const current = selectedMonth >= getCurrentCycleMonthKey(startDay)
  const [year, month] = selectedMonth.split('-').map(Number)
  const range = getCustomMonthRange(selectedMonth, startDay)
  const label = formatDateRange(range.start, range.end)
  const move = (delta: number) => {
    const date = new Date(year, month - 1 + delta, 1)
    setSelectedMonth(
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
    )
  }
  const line = variant === 'line'
  return (
    <div
      className={`flex items-center ${line ? 'h-11 px-1' : 'gap-0.5'} ${className}`}
      role="group"
      aria-label="Cycle"
    >
      <Button variant="ghost" size="icon" aria-label="Previous cycle" onClick={() => move(-1)}>
        <ChevronLeft />
      </Button>
      {line ? (
        <Button variant="ghost" className="gap-1 px-1 text-foreground" onClick={onOpenMonths} aria-haspopup="dialog">
          {label}
          <ChevronDown className="text-muted-foreground" />
        </Button>
      ) : (
        <span className="px-1 text-center text-sm font-medium whitespace-nowrap">{label}</span>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Next cycle"
        disabled={current}
        onClick={() => move(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  )
}
