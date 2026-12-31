// Category breakdown. Up to LIST_MAX_CATEGORIES every category is a row; above that the top
// RANKED_TOP are, and the tail rolls into one "Other" row with its own share.

import type { Category, Transaction } from '@/types'
import { amountInCurrency, type RateTable } from './exchangeRates.ts'

export const LIST_MAX_CATEGORIES = 12
export const RANKED_TOP = 8

const NO_CATEGORY = '__none__'
const NO_SUBCATEGORY = '__none__'

interface BreakdownTx {
  type: 'income' | 'expense' | 'transfer'
  amount: number
  currency: string
  exchange_rate?: number | null
  category_id?: string | null
  subcategory_id?: string | null
  subcategory?: { id: string; name: string } | null
}

interface BreakdownCategory {
  name: string
  color: string
}

export interface SubcategorySlice {
  key: string
  name: string
  amount: number
  /** Share of the parent category, 0–1. */
  share: number
}

export interface CategorySlice {
  /** Category id, or '__none__' for uncategorized. Names are not unique; ids are. */
  key: string
  name: string
  color: string
  amount: number
  /** Share of total expenses, 0–1. */
  share: number
  subcategories: SubcategorySlice[]
}

export interface OtherSlice {
  count: number
  amount: number
  share: number
  rows: CategorySlice[]
}

export interface BreakdownRollup {
  total: number
  top: CategorySlice[]
  other: OtherSlice | null
}

const shareOf = (amount: number, total: number) => (total > 0 ? amount / total : 0)

export interface CategoryBreakdownResult {
  rows: CategorySlice[]
  /** Currencies left out of every row because no exchange rate converts them (LED-183). */
  excludedCurrencies: string[]
}

/** Expenses by category, converted into `target`; a row with no rate is left out and named. */
export function buildCategoryBreakdown(
  transactions: BreakdownTx[],
  categoryById: Map<string, BreakdownCategory>,
  target: string,
  table: RateTable | null = null,
): CategoryBreakdownResult {
  const map = new Map<string, { name: string; color: string; amount: number; subs: Map<string, { name: string; amount: number }> }>()
  const excluded = new Set<string>()
  for (const t of transactions) {
    if (t.type !== 'expense') continue
    const amount = amountInCurrency({ ...t, exchange_rate: t.exchange_rate ?? null }, target, table)
    if (amount === null) {
      excluded.add(t.currency)
      continue
    }
    const key = t.category_id ?? NO_CATEGORY
    let entry = map.get(key)
    if (!entry) {
      const cat = t.category_id ? categoryById.get(t.category_id) : undefined
      entry = { name: cat?.name ?? 'Uncategorized', color: cat?.color ?? 'var(--muted-foreground)', amount: 0, subs: new Map() }
      map.set(key, entry)
    }
    entry.amount += amount

    const subKey = t.subcategory_id ?? NO_SUBCATEGORY
    const sub = entry.subs.get(subKey)
    if (sub) sub.amount += amount
    else entry.subs.set(subKey, { name: t.subcategory_id ? (t.subcategory?.name ?? 'Subcategory') : 'No subcategory', amount })
  }

  const total = Array.from(map.values()).reduce((sum, e) => sum + e.amount, 0)
  const rows = Array.from(map.entries())
    .map(([key, e]) => ({
      key,
      name: e.name,
      color: e.color,
      amount: e.amount,
      share: shareOf(e.amount, total),
      subcategories: Array.from(e.subs.entries())
        .map(([subKey, s]) => ({ key: subKey, name: s.name, amount: s.amount, share: shareOf(s.amount, e.amount) }))
        .sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.amount - a.amount)

  return { rows, excludedCurrencies: [...excluded].sort() }
}

/** Every category at 12 or fewer; above that the top 8 plus one "Other" row. */
export function rollupBreakdown(rows: CategorySlice[]): BreakdownRollup {
  const total = rows.reduce((sum, r) => sum + r.amount, 0)
  if (rows.length <= LIST_MAX_CATEGORIES) return { total, top: rows, other: null }

  const top = rows.slice(0, RANKED_TOP)
  const tail = rows.slice(RANKED_TOP)
  const amount = tail.reduce((sum, r) => sum + r.amount, 0)
  return {
    total,
    top,
    other: { count: tail.length, amount, share: shareOf(amount, total), rows: tail },
  }
}

/**
 * The rail's "Top categories, this filter" (29a): the biggest few, the rest as one "Other" line.
 * A single category left over is shown by name, so "Other" always stands for two or more (LED-227).
 */
export function topCategories(
  rows: CategorySlice[],
  count = 4,
): { top: CategorySlice[]; other: { count: number; amount: number } | null } {
  if (rows.length <= count + 1) return { top: rows, other: null }
  const top = rows.slice(0, count)
  const tail = rows.slice(count)
  return { top, other: { count: tail.length, amount: tail.reduce((sum, r) => sum + r.amount, 0) } }
}

/** Expenses by category between two dates, the largest first, for Home. One without a category is left out, and so is a row with no rate, whose currency is returned. */
export function groupExpensesByCategory(
  transactions: Transaction[],
  categories: Category[],
  startDate: string,
  endDate: string,
  limit: number,
  target: string,
  table: RateTable | null = null,
): { rows: { name: string; color: string; icon: string; amount: number }[]; excludedCurrencies: string[] } {
  const map: Record<string, { name: string; color: string; icon: string; amount: number }> = {}
  const excluded = new Set<string>()
  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.date < startDate || tx.date > endDate || !tx.category_id) continue
    const amount = amountInCurrency(tx, target, table)
    if (amount === null) {
      excluded.add(tx.currency)
      continue
    }
    const cat = categories.find((c) => c.id === tx.category_id)
    if (!map[tx.category_id]) {
      map[tx.category_id] = {
        name: cat?.name ?? 'Unknown',
        color: cat?.color ?? '#94a3b8',
        icon: cat?.icon ?? '',
        amount: 0,
      }
    }
    map[tx.category_id].amount += amount
  }
  return {
    rows: Object.values(map).sort((a, b) => b.amount - a.amount).slice(0, limit),
    excludedCurrencies: [...excluded].sort(),
  }
}
