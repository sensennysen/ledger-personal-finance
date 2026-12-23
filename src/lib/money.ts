import { displayFormat } from './displayFormat.ts'
import { trueMinus } from './entryAmount.ts'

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

/** A positive number typed with the chosen format's separators ("1.234,5" in German), or null when it is not one. */
export function parseTypedNumber(text: string): number | null {
  const parts = new Intl.NumberFormat(displayFormat().numberLocale).formatToParts(12345.6)
  const separator = (type: 'group' | 'decimal', fallback: string) => parts.find((part) => part.type === type)?.value ?? fallback
  const decimal = separator('decimal', '.')
  const group = separator('group', ',').replace(/\s/, ' ')
  const [whole, fraction = '', ...extra] = text.trim().replace(/\s/g, ' ').split(decimal)
  const groups = whole.split(group)
  const grouped = groups.length === 1 || (groups[0].length <= 3 && groups.slice(1).every((part) => part.length === 3))
  const digits = `${groups.join('')}.${fraction}`
  if (extra.length > 0 || !grouped || !/^(\d+\.\d*|\.\d+)$/.test(digits)) return null
  return Number(digits)
}
