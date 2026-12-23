import { formatEntryDate } from './entryDate.ts'

export type Lookback = '30d' | '90d' | 'ytd' | '12m'

export const LOOKBACK_OPTIONS: { value: Lookback; label: string }[] = [
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: 'ytd', label: 'Year to date' },
  { value: '12m', label: '12 months' },
]

export const DEFAULT_LOOKBACK: Lookback = '12m'

export interface LookbackBucket {
  start: string
  end: string
  label: string
}

const BUCKET_SIZE: Record<Lookback, 'day' | 'week' | 'month'> = {
  '30d': 'day',
  '90d': 'week',
  ytd: 'month',
  '12m': 'month',
}

function dateStr(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function shortDate(date: Date): string {
  return formatEntryDate(dateStr(date), { withYear: false })
}

function monthBucket(monthStart: Date, today: Date): LookbackBucket {
  const isCurrent =
    monthStart.getFullYear() === today.getFullYear() && monthStart.getMonth() === today.getMonth()
  const monthEnd = isCurrent
    ? today
    : new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0)
  const label = monthStart.getFullYear() !== today.getFullYear()
    ? monthStart.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
    : monthStart.toLocaleDateString('en-US', { month: 'short' })
  return { start: dateStr(monthStart), end: dateStr(monthEnd), label }
}

/**
 * Contiguous, non-overlapping buckets for a trend chart's lookback, oldest
 * first, the last one ending on `today`. Bucket size adapts to the range:
 * 30 days daily, 90 days weekly, year to date and 12 months monthly.
 */
export function getLookbackBuckets(lookback: Lookback, today: Date): LookbackBucket[] {
  const y = today.getFullYear()
  const m = today.getMonth()
  const d = today.getDate()

  if (lookback === '30d') {
    return Array.from({ length: 30 }, (_, i) => {
      const day = new Date(y, m, d - (29 - i))
      return { start: dateStr(day), end: dateStr(day), label: shortDate(day) }
    })
  }

  if (lookback === '90d') {
    return Array.from({ length: 13 }, (_, i) => {
      const start = new Date(y, m, d - (12 - i) * 7 - 6)
      const end = new Date(y, m, d - (12 - i) * 7)
      return { start: dateStr(start), end: dateStr(end), label: shortDate(start) }
    })
  }

  const months = lookback === 'ytd' ? m + 1 : 12
  return Array.from({ length: months }, (_, i) =>
    monthBucket(new Date(y, m - (months - 1 - i), 1), today),
  )
}

/**
 * The buckets from the one holding the first entry on (LED-371): months before anyone used the app are not
 * months without spending. `trimmed` says whether any were left out, so the chart can name where it starts.
 */
export function sinceFirstEntry(buckets: readonly LookbackBucket[], firstDate: string | null): { buckets: LookbackBucket[]; trimmed: boolean } {
  if (firstDate === null) return { buckets: [...buckets], trimmed: false }
  const kept = buckets.filter((bucket) => bucket.end >= firstDate)
  return kept.length === 0 ? { buckets: [...buckets], trimmed: false } : { buckets: kept, trimmed: kept.length < buckets.length }
}

/** "Since your first entry in September", or how the bars are cut: "By week, Jun 19 – Sep 17". */
export function lookbackNote(lookback: Lookback, firstDate: string | null, today: Date): string {
  const { buckets, trimmed } = sinceFirstEntry(getLookbackBuckets(lookback, today), firstDate)
  if (trimmed && firstDate) return firstEntryNote(firstDate, today)
  const [year, month, day] = buckets[0].start.split('-').map(Number)
  return `By ${BUCKET_SIZE[lookback]}, ${shortDate(new Date(year, month - 1, day))} – ${shortDate(today)}`
}

export function firstEntryNote(firstDate: string, today: Date): string {
  const [year, month] = firstDate.split('-').map(Number)
  const name = new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long' })
  return `Since your first entry in ${name}${year === today.getFullYear() ? '' : ` ${year}`}`
}
