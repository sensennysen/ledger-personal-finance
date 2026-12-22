import { useState } from 'react'
import { Check, GripVertical, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { ReorderButtons } from '@/components/categories/ReorderButtons'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { FormError } from '@/components/ui/form-error'
import { Input } from '@/components/ui/input'
import { SkeletonText } from '@/components/ui/skeleton'
import { useNotify } from '@/contexts/notificationState'
import { useRowReorder } from '@/hooks/useRowReorder'
import { useSubcategories } from '@/hooks/useSubcategories'
import { clashSentence, findNameClash } from '@/lib/categoryNames'
import type { Sides } from '@/lib/categoryUsage'
import type { FormErrorValue } from '@/lib/dataErrors'
import { cn, formatCurrency } from '@/lib/utils'
import type { Category, Subcategory } from '@/types'

/** A category's subcategories with what each took this cycle; added, renamed, ordered and deleted here. */
export function SubcategoryList({ category, spendBySub, side, currency }: {
  category: Category
  /** Null while usage is not available: a dash, never zero. */
  spendBySub: Map<string, Sides> | null
  side: keyof Sides
  currency: string
}) {
  const { subcategories, loading, createSubcategory, updateSubcategory, deleteSubcategory, updateSubcategoryOrder } = useSubcategories(category.id)
  const notify = useNotify()
  const [addName, setAddName] = useState('')
  const [addError, setAddError] = useState<FormErrorValue>(null)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Subcategory | null>(null)
  const [editName, setEditName] = useState('')
  const [editError, setEditError] = useState<FormErrorValue>(null)
  const [deleting, setDeleting] = useState<Subcategory | null>(null)
  const [ordering, setOrdering] = useState(false)
  const { rowProps, rowClass, move, announcement } = useRowReorder({
    scope: 'sub',
    ids: subcategories.map((sub) => sub.id),
    enabled: ordering,
    nameOf: (id) => subcategories.find((sub) => sub.id === id)?.name ?? 'Subcategory',
    onSave: async (ids) => {
      const { error } = await updateSubcategoryOrder(ids)
      if (error) notify({ severity: 'failure', title: "Couldn't change the order", body: error })
    },
  })

  const add = async () => {
    const name = addName.trim()
    if (!name) { setAddError('Name is required'); return }
    if (findNameClash(name, subcategories)) { setAddError(clashSentence('subcategory', name, category.name)); return }
    setAdding(true)
    const { error, errorDetail } = await createSubcategory(name)
    setAdding(false)
    if (error) { setAddError({ message: error, detail: errorDetail ?? null }); return }
    setAddName('')
    setAddError(null)
  }

  const rename = async () => {
    if (!editing) return
    const name = editName.trim()
    if (!name) { setEditError('Name is required'); return }
    if (findNameClash(name, subcategories, editing)) { setEditError(clashSentence('subcategory', name, category.name)); return }
    const { error, errorDetail } = await updateSubcategory(editing.id, { name })
    if (error) { setEditError({ message: error, detail: errorDetail ?? null }); return }
    setEditing(null)
  }

  return (
    <section aria-labelledby="subcategories-heading">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h3 id="subcategories-heading" className="font-medium">Subcategories</h3>
        {subcategories.length > 1 && (
          <Button variant="ghost" size="sm" aria-pressed={ordering} onClick={() => setOrdering((on) => !on)}>
            {ordering ? <><Check />Done</> : 'Reorder'}
          </Button>
        )}
      </div>
      <div className="sr-only" aria-live="polite">{announcement}</div>
      {loading ? (
        <p className="flex h-10 items-center justify-between" aria-busy="true"><SkeletonText className="w-28" /><SkeletonText className="w-14" /></p>
      ) : (
        <ul>
          {subcategories.map((sub, index) => (
            <li key={sub.id} {...rowProps(sub.id)} className={cn('flex min-h-10 items-center gap-2 border-t border-border first:border-t-0', rowClass(sub.id))}>
              {editing?.id === sub.id ? (
                <form className="flex-1 py-2" onSubmit={(event) => { event.preventDefault(); void rename() }}>
                  <div className="flex gap-2">
                    <Input
                      aria-label={`New name for ${sub.name}`}
                      className="h-(--control-h) flex-1"
                      value={editName}
                      onChange={(event) => { setEditName(event.target.value); setEditError(null) }}
                      onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setEditing(null) } }}
                      autoFocus
                    />
                    <Button type="submit">Save</Button>
                    <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                  </div>
                  <FormError error={editError} className="mt-1 px-0 text-xs" />
                </form>
              ) : (
                <>
                  {ordering && <GripVertical className="reorder-handle size-4 shrink-0 text-muted-foreground" aria-hidden />}
                  <span className="min-w-0 flex-1 truncate">{sub.name}</span>
                  <span className="money text-ink-2">{spendBySub === null ? '–' : formatCurrency(spendBySub.get(sub.id)?.[side] ?? 0, currency)}</span>
                  {ordering ? (
                    <ReorderButtons scope="sub" id={sub.id} name={sub.name} index={index} count={subcategories.length} onMove={move} />
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`More for ${sub.name}`} />}><MoreHorizontal /></DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onClick={() => { setEditing(sub); setEditName(sub.name); setEditError(null) }}><Pencil />Rename</DropdownMenuItem>
                        <DropdownMenuItem variant="destructive" onClick={() => setDeleting(sub)}><Trash2 />Delete</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); void add() }}>
        <Input
          aria-label="New subcategory name"
          className="h-(--control-h) flex-1"
          placeholder="New subcategory name"
          value={addName}
          onChange={(event) => { setAddName(event.target.value); setAddError(null) }}
        />
        <Button type="submit" variant="outline" disabled={adding}>{adding ? 'Adding…' : 'Add'}</Button>
      </form>
      <FormError error={addError} className="mt-1 px-0 text-xs" />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete subcategory?</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete "{deleting?.name}". Transactions using it will lose this subcategory, and a budget on it will track all of {category.name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!deleting) return
                setDeleting(null)
                const { error } = await deleteSubcategory(deleting.id)
                if (error) notify({ severity: 'failure', title: "Couldn't delete the subcategory", body: error })
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
