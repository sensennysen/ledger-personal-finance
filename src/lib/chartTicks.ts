import { formatNumber } from './money.ts'

const UNITS: [number, string][] = [
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'k'],
]

const oneDecimal = (n: number) => Math.round(n * 10) / 10

/**
 * Short y-axis tick label for a money chart: 8000 → "8k", 1200000 → "1.2M" ("1,2M" where the number format has a decimal comma).
 * No currency symbol; the tooltip carries the full formatted amount.
 */
export function abbreviateTick(value: number): string {
  const abs = Math.abs(value)
  const whole = Math.round(abs)
  if (whole === 0) return '0'
  const sign = value < 0 ? '−' : ''
  for (let i = 0; i < UNITS.length; i++) {
    const [size, suffix] = UNITS[i]
    if (whole < size) continue
    const scaled = oneDecimal(abs / size)
    // 999,960 rounds to "1000k"; say "1M" instead.
    if (scaled >= 1000 && i > 0) return `${sign}${formatNumber(oneDecimal(abs / UNITS[i - 1][0]))}${UNITS[i - 1][1]}`
    return `${sign}${formatNumber(scaled)}${suffix}`
  }
  return `${sign}${whole}`
}

/**
 * An x-axis label, which in the year-first date format leaves the year out: "2026-12-22" → "12-22". The chart's
 * note and tooltip name it, and ten characters under a daily bar run off the edge. Other labels stay as they are.
 */
export function axisDateTick(label: string): string {
  return label.replace(/^\d{4}-(\d{2}-\d{2})$/, '$1')
}

/**
 * X-axis labels for a chart too narrow to show them all (LED-204): every other one, counted
 * back from the last so the newest label is always there. Returns `undefined` when there is room,
 * which leaves the chart's own tick choice untouched.
 */
export function thinCategoryTicks<T>(values: readonly T[], narrow: boolean): T[] | undefined {
  if (!narrow || values.length < 3) return undefined
  const ticks: T[] = []
  for (let i = values.length - 1; i >= 0; i -= 2) ticks.unshift(values[i])
  return ticks
}
