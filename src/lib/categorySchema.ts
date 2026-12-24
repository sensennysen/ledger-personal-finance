import { z } from 'zod'

export const DEFAULT_CATEGORY_ICON = '\u{1F3F7}\uFE0F'

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  type: z.enum(['income', 'expense', 'both']),
  color: z.string(),
  icon: z.string(),
  counts_as_salary: z.boolean(),
})

export type CategoryFormValues = z.infer<typeof categorySchema>
export type CategoryType = CategoryFormValues['type']

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = { expense: 'Expense', income: 'Income', both: 'Both' }

/** The types a new category may have to show up in an entry's own list; every type when there is no entry. */
export function categoryTypesFor(entryType?: 'income' | 'expense'): CategoryType[] {
  return entryType ? [entryType, 'both'] : ['expense', 'income', 'both']
}
