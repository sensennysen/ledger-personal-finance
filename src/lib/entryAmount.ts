import { MINUS } from './netSign.ts'

export type EntryType = 'income' | 'expense' | 'transfer'

/**
 * One rule for every entry amount (LED-364): money in is "+" and green, money out carries a true minus in
 * ink, and a transfer has no sign in muted ink because it changes no total. Red is kept for trouble.
 */
export function entrySign(type: EntryType): string {
  return type === 'income' ? '+' : type === 'expense' ? MINUS : ''
}

export function entryAmountClass(type: EntryType): string {
  return type === 'income' ? 'text-income' : type === 'transfer' ? 'text-muted-foreground' : 'text-foreground'
}

/** Intl writes a hyphen before negative money; figures use U+2212, which is as wide as the digits. */
export function trueMinus(text: string): string {
  return text.replace('-', MINUS)
}

/**
 * What the amount field shows. Typed text stays as typed; a saved or suggested number reads as money,
 * so 12.5 is 12.50. A new entry's 0 is empty, so typing starts from nothing.
 */
export function amountInputText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value !== 'number' || !Number.isFinite(value) || value === 0) return ''
  const text = String(value)
  return /\.\d$/.test(text) ? `${text}0` : text
}
