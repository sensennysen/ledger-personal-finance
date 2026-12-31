import { formatCurrency } from './money.ts'
import { signPrefix } from './netSign.ts'

/** Signed per-currency amounts joined with " · "; currencies are never added together. */
export function formatNet(net: Record<string, number>): string {
  return Object.entries(net)
    .map(([currency, amount]) => `${signPrefix(amount)}${formatCurrency(Math.abs(amount), currency)}`)
    .join(' · ')
}

/** "€340.30 + $3,658.43", where the words around it say whether it came in or went out. */
export function formatFlow(net: Record<string, number>): string {
  return Object.entries(net).map(([currency, amount]) => formatCurrency(Math.abs(amount), currency)).join(' + ')
}
