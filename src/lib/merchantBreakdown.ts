// Spending by merchant: expenses with the same description, ignoring case and outer spaces.

import { amountInCurrency, type RateTable } from './exchangeRates.ts'

interface MerchantTx {
  type: string
  description: string
  amount: number
  currency: string
  exchange_rate?: number | null
}

export interface MerchantRow {
  displayName: string
  amount: number
  count: number
}

/** The largest merchants in `target`; an expense with no rate is left out and its currency named, never counted at 1. */
export function buildMerchantBreakdown(transactions: readonly MerchantTx[], target: string, table: RateTable | null = null, limit = 10): { rows: MerchantRow[]; excludedCurrencies: string[] } {
  const map = new Map<string, MerchantRow>()
  const excluded = new Set<string>()
  for (const t of transactions) {
    const name = t.description.trim()
    if (t.type !== 'expense' || !name) continue
    const amount = amountInCurrency({ ...t, exchange_rate: t.exchange_rate ?? null }, target, table)
    if (amount === null) {
      excluded.add(t.currency)
      continue
    }
    const key = name.toLowerCase()
    const row = map.get(key)
    if (row) {
      row.amount += amount
      row.count += 1
    } else map.set(key, { displayName: name, amount, count: 1 })
  }
  return { rows: [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, limit), excludedCurrencies: [...excluded].sort() }
}
