import { displayFormat } from './displayFormat.ts'
import { trueMinus } from './entryAmount.ts'

/** A sum in whole cents. A half goes up, so -0.025 is -0.02; money on screen (formatCurrency) rounds it to −0.03. */
export const round2 = (value: number) => Math.round(value * 100) / 100

/** Money with two decimals in the number format chosen in Settings, or in `locale` when a file needs a fixed one. */
export function formatCurrency(
  amount: number,
  currencyCode: string = 'USD',
  options?: Intl.NumberFormatOptions,
  locale: string = displayFormat().numberLocale,
): string {
  try {
    return trueMinus(new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      ...options,
    }).format(amount))
  } catch {
    // Intl rejects a malformed currency code; the amount still has to show.
    return trueMinus(`${currencyCode} ${amount.toFixed(2)}`)
  }
}

/** A count, a rate or any other plain number, with the same separators as the money beside it. */
export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return trueMinus(new Intl.NumberFormat(displayFormat().numberLocale, options).format(value))
}

/** Puts a short figure ("1.5k") where `currencyCode`'s symbol goes in the chosen format: "$1.5k", "1,5k €". */
export function withCurrencySymbol(figure: string, currencyCode: string, symbol: string): string {
  const parts = new Intl.NumberFormat(displayFormat().numberLocale, {
    style: 'currency',
    currency: currencyCode,
    maximumFractionDigits: 0,
  }).formatToParts(1)
  return parts
    .map((part) => (part.type === 'integer' ? figure : part.type === 'currency' ? symbol : part.value))
    .join('')
}

/** A positive number typed with the chosen format's separators ("1.234,50" in German) as "1234.50", or null when it is not one. */
export function plainDecimal(text: string): string | null {
  const parts = new Intl.NumberFormat(displayFormat().numberLocale).formatToParts(12345.6)
  const separator = (type: 'group' | 'decimal', fallback: string) => parts.find((part) => part.type === type)?.value ?? fallback
  const decimal = separator('decimal', '.')
  const group = separator('group', ',').replace(/\s/, ' ')
  const [whole, fraction = '', ...extra] = text.trim().replace(/\s/g, ' ').split(decimal)
  const groups = whole.split(group)
  // "0,458" is no grouped number.
  const grouped = groups.length === 1 || (/^[1-9]/.test(groups[0]) && groups[0].length <= 3 && groups.slice(1).every((part) => part.length === 3))
  const digits = `${groups.join('')}.${fraction}`
  if (extra.length > 0 || !grouped || !/^(\d+\.\d*|\.\d+)$/.test(digits)) return null
  return digits
}

/** The same as a number. */
export function parseTypedNumber(text: string): number | null {
  const digits = plainDecimal(text)
  return digits === null ? null : Number(digits)
}
