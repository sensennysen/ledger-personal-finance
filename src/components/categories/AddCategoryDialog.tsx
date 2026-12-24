import { useState, type ComponentProps } from 'react'
import { CategoryForm } from '@/components/categories/CategoryForm'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FormError } from '@/components/ui/form-error'
import { useCategories } from '@/hooks/useCategories'
import { clashSentence, findNameClash } from '@/lib/categoryNames'
import { categoryTypesFor, type CategoryFormValues } from '@/lib/categorySchema'
import type { FormErrorValue } from '@/lib/dataErrors'

/**
 * Adds a category, from the Categories page or from an entry's category list. Inside another form, render it
 * outside that form's <form>: a submit bubbles through React's tree and would save the entry too.
 */
export function AddCategoryDialog({ open, onOpenChange, entryType, onCreated, finalFocus }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The kind of entry being written; only types that entry can use are offered. */
  entryType?: 'income' | 'expense'
  onCreated?: (id: string) => void
  finalFocus?: ComponentProps<typeof DialogContent>['finalFocus']
}) {
  const { categories, createCategory } = useCategories()
  const [error, setError] = useState<FormErrorValue>(null)
  const change = (next: boolean) => {
    if (!next) setError(null)
    onOpenChange(next)
  }

  const create = async (values: CategoryFormValues) => {
    if (findNameClash(values.name, categories)) { setError(clashSentence('category', values.name)); return }
    const result = await createCategory(values)
    if (result.error) { setError({ message: result.error, detail: result.errorDetail ?? null }); return }
    if (result.id) onCreated?.(result.id)
    change(false)
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-w-md" dimParent finalFocus={finalFocus}>
        <DialogHeader><DialogTitle>Add category</DialogTitle></DialogHeader>
        <FormError error={error} />
        <CategoryForm types={categoryTypesFor(entryType)} onSubmit={create} onClose={() => change(false)} />
      </DialogContent>
    </Dialog>
  )
}
