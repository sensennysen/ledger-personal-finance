import { displayFormat } from './displayFormat.ts'

export type EntryDateFormat = 'MDY' | 'DMY' | 'YMD'

/**
 * How a date reads in the app: "Dec 22", with the year only when the date alone could be mistaken: in another
 * year and more than half a year away. In December, a bill on "Jan 5" is next month's. The day-first
 * and ISO orders come from the Settings date preference, which applies unless a `format` is given. ISO always
 * keeps its year: "12-22" is ambiguous.
 */
export function formatEntryDate(
  value: string,
  { format = displayFormat().dateFormat, today = new Date(), withYear }: { format?: EntryDateFormat; today?: Date; withYear?: boolean } = {},
): string {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return value
  const [, year, month, day] = match
  if (format === 'YMD') return `${year}-${month}-${day}`
  const name = new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString('en-US', { month: 'short' })
  const days = Math.abs(new Date(Number(year), Number(month) - 1, Number(day)).getTime() - today.getTime()) / 86_400_000
  const showYear = withYear ?? (Number(year) !== today.getFullYear() && days > 183)
  const dayNumber = String(Number(day))
  if (format === 'DMY') return `${dayNumber} ${name}${showYear ? ` ${year}` : ''}`
  return `${name} ${dayNumber}${showYear ? `, ${year}` : ''}`
}

/**
 * "Dec 1 – 31", "Dec 25 – Jan 24", with years only when the range leaves the current one. Day first reads
 * "1 – 31 Dec". Year first shortens the end to what differs, as ISO 8601 does: "2026-12-01 – 31". A range of
 * one day, such as a cycle on its first day, is just that day.
 */
export function formatDateRange(
  start: string,
  end: string,
  today: Date = new Date(),
  format: EntryDateFormat = displayFormat().dateFormat,
): string {
  const sameYear = start.slice(0, 4) === end.slice(0, 4)
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  const withYear = !sameYear || Number(end.slice(0, 4)) !== today.getFullYear()
  const to = formatEntryDate(end, { format, today, withYear })
  if (start === end) return to
  if (format === 'YMD') return `${start} – ${end.slice(sameMonth ? 8 : sameYear ? 5 : 0)}`
  const from = formatEntryDate(start, { format, today, withYear: !sameYear })
  if (!sameMonth) return `${from} – ${to}`
  return format === 'DMY'
    ? `${Number(start.slice(8, 10))} – ${to}`
    : `${from} – ${Number(end.slice(8, 10))}${withYear ? `, ${end.slice(0, 4)}` : ''}`
}
