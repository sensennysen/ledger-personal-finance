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
