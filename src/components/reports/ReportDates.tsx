import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type Range = { start: string; end: string }

/**
 * Reports follows the cycle in the header; this picks any other dates in its place. The range covers
 * everything the cycle would: the totals, the breakdowns, the table and both exports.
 */
export function ReportDates({ custom, cycleRange, label, iconOnly = false, onChange }: {
  /** The picked range, or null while Reports follows the cycle. */
  custom: Range | null
  /** The selected cycle, which a new range starts from. */
  cycleRange: Range
  /** What the report covers. */
  label: string
  /** The phone bar has room for the icon alone. */
  iconOnly?: boolean
  onChange: (range: Range | null) => void
}) {
  const [open, setOpen] = useState(false)
  const shown = custom ?? cycleRange
  // A cleared field is ignored; a start after the end (or an end before the start) moves the other with it.
  const setStart = (value: string) => { if (value) onChange({ start: value, end: value > shown.end ? value : shown.end }) }
  const setEnd = (value: string) => { if (value) onChange({ start: value < shown.start ? value : shown.start, end: value }) }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={iconOnly
          ? <Button variant="ghost" size="icon" className="size-11 [&_svg]:size-5" aria-label={custom ? `Dates: ${label}` : 'Choose dates'} />
          : <Button variant="outline" />}
      >
        <CalendarDays />{!iconOnly && <span className="max-lg:sr-only">{custom ? label : 'Choose dates'}</span>}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 gap-4 p-4" aria-label="Report dates">
        <div className="grid gap-1.5">
          <Label htmlFor="report-start">From</Label>
          <Input id="report-start" type="date" value={shown.start} max={shown.end} onChange={(event) => setStart(event.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="report-end">To</Label>
          <Input id="report-end" type="date" value={shown.end} min={shown.start} onChange={(event) => setEnd(event.target.value)} />
        </div>
        {custom && <Button variant="outline" onClick={() => { onChange(null); setOpen(false) }}>Back to the cycle</Button>}
      </PopoverContent>
    </Popover>
  )
}
