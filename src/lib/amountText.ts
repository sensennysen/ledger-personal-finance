import { displayFormat } from './displayFormat.ts'
import { formatNumber, plainDecimal } from './money.ts'

/** What an amount box hands its form for text that is no number: it fails validation instead of saving as 0. */
export const UNREADABLE_AMOUNT = 'NaN'

const CANONICAL = /^-?\d*\.?\d+$/

/**
 * Text typed in an amount box as the plain decimal a form keeps ("1234.50"), '' when empty, or
 * UNREADABLE_AMOUNT. The separators of the number format chosen in Settings win, so "1.234" is 1234 in
 * German. Other separators are read only when they can mean one thing: "12.50" is 12.50 in every format,
 * because a keypad may have only one of the two keys.
 */
export function readAmount(text: string): string {
  const trimmed = text.trim()
  if (trimmed === '') return ''
  const negative = /^[-−]/.test(trimmed)
  const digits = negative ? trimmed.slice(1).trim() : trimmed
  const plain = plainDecimal(digits) ?? otherSeparators(digits)
  if (plain === null) return UNREADABLE_AMOUNT
  // "012." is 12; the zeros typed after the decimal stay, so 12.50 does not turn into 12.5.
  const value = plain.replace(/\.$/, '').replace(/^0+(?=\d)/, '').replace(/^\./, '0.')
  return negative && Number(value) !== 0 ? `-${value}` : value
}

function otherSeparators(text: string): string | null {
  const decimalAt = Math.max(text.lastIndexOf('.'), text.lastIndexOf(','))
  if (decimalAt < 0) return null
  const whole = text.slice(0, decimalAt)
  const fraction = text.slice(decimalAt + 1)
  const group = text[decimalAt] === '.' ? ',' : '.'
  if (!/^\d*$/.test(fraction) || whole.includes(text[decimalAt])) return null
  if (whole.includes(group)) {
    if (!/^[1-9]\d{0,2}([.,]\d{3})+$/.test(whole)) return null
  } else if (!/^\d*$/.test(whole) || (fraction.length === 3 && !/^0*$/.test(whole))) {
    // "1.234" may be a grouped thousand or three decimals.
    return null
  }
  return whole + fraction === '' ? null : `${whole.replaceAll(group, '')}.${fraction}`
}

/** A form's amount as the box shows it: "1234.5" is "1234,5" in German. Anything but a plain number is empty. */
export function showAmount(value: unknown): string {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : ''
  if (!CANONICAL.test(text)) return ''
  const decimal = new Intl.NumberFormat(displayFormat().numberLocale).formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.'
  return text.replace('.', decimal)
}

/** Whether a form still holds what the box last gave it, so the text can stay as it was typed. */
export function sameAmount(given: string, held: unknown): boolean {
  const heldNumber = Number(held ?? 0)
  // A form that keeps numbers may hold an unreadable amount as 0.
  if (given === UNREADABLE_AMOUNT) return Number.isNaN(heldNumber) || heldNumber === 0
  return Number(given) === heldNumber
}

export const unreadableAmountMessage = () =>
  `Enter an amount like ${formatNumber(1234.5, { minimumFractionDigits: 2 })}`
