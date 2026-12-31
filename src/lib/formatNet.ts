import { formatCurrency } from './money.ts'
import { signPrefix } from './netSign.ts'

/** Signed per-currency amounts joined with " · "; currencies are never added together. */
export function formatNet(net: Record<string, number>): string {
  return Object.entries(net)
    .map(([currency, amount]) => `${signPrefix(amount)}${formatCurrency(Math.abs(amount), currency)}`)
    .join(' · ')
}
