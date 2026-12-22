import { useCycle } from '@/contexts/cycleState'
import { useBudgets } from '@/hooks/useBudgets'
import { budgetForEntry, budgetLeft } from '@/lib/budgetImpact'
import { monthKeyOf } from '@/lib/monthJump'
import { formatCurrency } from '@/lib/utils'

/** What the chosen category's budget has left in the cycle the entry falls in. Nothing without a budget. */
export function BudgetLeftNote({ categoryId, subcategoryId, date }: { categoryId: string; subcategoryId: string | null; date: string }) {
  const { startDay } = useCycle()
  const { budgets, loading } = useBudgets({ selectedMonth: monthKeyOf(date, startDay), startDay })
  const budget = loading ? undefined : budgetForEntry(budgets, { category_id: categoryId, subcategory_id: subcategoryId })
  const left = budget ? budgetLeft(budget) : null
  if (!budget || left === null) return null
  const name = budget.subcategory?.name ?? budget.category?.name ?? budget.name
  const amount = <span className="money">{formatCurrency(Math.abs(left), budget.currency)}</span>
  return left < 0
    ? <span className="text-expense">{name} is {amount} over budget</span>
    : <span>{name} has {amount} left</span>
}
