import { useState } from 'react'
import { GripVertical, Trash2 } from 'lucide-react'
import { ReorderButtons } from '@/components/categories/ReorderButtons'
import { Button } from '@/components/ui/button'
import { CategoryLabel } from '@/components/ui/category-icon'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { InlineLoadError } from '@/components/ui/error-state'
import { FormError } from '@/components/ui/form-error'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { SkeletonText } from '@/components/ui/skeleton'
import { useNotify } from '@/contexts/notificationState'
import { useRowReorder } from '@/hooks/useRowReorder'
import type { TransactionRule, useTransactionRules } from '@/hooks/useTransactionRules'
import type { FormErrorValue } from '@/lib/dataErrors'
import { topPriority } from '@/lib/ruleOrder'
import { cn } from '@/lib/utils'
import type { Category } from '@/types'

const KIND_LABELS = { any: 'Any', income: 'Income', expense: 'Expense', transfer: 'Transfer' } as const
type Kind = keyof typeof KIND_LABELS

/** Words in a description that pick its category, tried from the top (LED-370). */
export function RulesDialog({ open, onOpenChange, categories, data }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: Category[]
  data: ReturnType<typeof useTransactionRules>
}) {
  const { rules, loading, error, refetch, createRule, deleteRule, updateRuleOrder } = data
  const notify = useNotify()
  const [keyword, setKeyword] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [kind, setKind] = useState<Kind>('any')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<FormErrorValue>(null)
  const { rowProps, rowClass, move, announcement } = useRowReorder({
    scope: 'rule',
    ids: rules.map((rule) => rule.id),
    enabled: rules.length > 1,
    nameOf: (id) => rules.find((rule) => rule.id === id)?.keyword ?? 'Rule',
    onSave: async (ids) => {
      const { error: orderError } = await updateRuleOrder(ids)
      if (orderError) notify({ severity: 'failure', title: "Couldn't change the order", body: orderError })
    },
  })

  const add = async () => {
    if (!keyword.trim()) { setFormError('Enter a word to look for'); return }
    if (!categoryId) { setFormError('Choose a category'); return }
    setSaving(true)
    const result = await createRule({ keyword: keyword.trim(), category_id: categoryId, type_hint: kind === 'any' ? null : kind, priority: topPriority(rules) })
    setSaving(false)
    if (result.error) { setFormError({ message: result.error, detail: result.errorDetail ?? null }); return }
    setKeyword('')
    setCategoryId('')
    setKind('any')
    setFormError(null)
  }

  // A rule is one line and quick to write again, so it goes with an Undo in place of a question first.
  const remove = async (rule: TransactionRule) => {
    const { error: deleteError } = await deleteRule(rule.id)
    if (deleteError) { notify({ severity: 'failure', title: "Couldn't delete the rule", body: deleteError }); return }
    notify({
      severity: 'success',
      title: `Deleted the rule for ${rule.keyword}`,
      action: { label: 'Undo', run: () => void createRule({ keyword: rule.keyword, category_id: rule.category_id, type_hint: rule.type_hint, priority: rule.priority }) },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Rules</DialogTitle>
          <DialogDescription>When a description contains the word, Ledger picks the category. If two match, the higher one wins.</DialogDescription>
        </DialogHeader>
        <div className="sr-only" aria-live="polite">{announcement}</div>
        {error && <InlineLoadError message="Couldn't load your rules." onRetry={() => void refetch()} />}
        {loading && rules.length === 0 ? (
          <p className="flex h-12 items-center" aria-busy="true"><SkeletonText className="w-48" /></p>
        ) : rules.length === 0 ? (
          !error && <p className="py-2 text-ink-2">No rules yet</p>
        ) : (
          <ol aria-label="Rules, first match first" className="-mx-1 max-h-[45vh] overflow-y-auto px-1">
            <li aria-hidden className="flex h-9 items-center gap-3 border-b border-border text-xs font-medium text-muted-foreground max-md:hidden">
              <span className="w-4" /><span className="flex-1">Contains</span><span className="flex-1">Category</span><span className="w-20">Kind</span><span className="w-21" />
            </li>
            {rules.map((rule, index) => (
              <li key={rule.id} {...rowProps(rule.id)} className={cn('flex min-h-12 items-center gap-3 border-b border-border bg-popover last:border-b-0', rowClass(rule.id))}>
                <GripVertical className={cn('reorder-handle size-4 shrink-0 text-muted-foreground', rules.length < 2 && 'invisible')} aria-hidden />
                <div className="flex min-w-0 flex-1 flex-col py-1 md:flex-row md:items-center md:gap-3">
                  <span className="money min-w-0 truncate md:flex-1">{rule.keyword}</span>
                  <span className="min-w-0 truncate max-md:text-meta max-md:text-muted-foreground md:flex-1">
                    {rule.category?.name ?? 'Deleted category'}{rule.type_hint && <span className="md:hidden">, {KIND_LABELS[rule.type_hint].toLowerCase()}</span>}
                  </span>
                  <span className="w-20 text-ink-2 max-md:hidden">{KIND_LABELS[rule.type_hint ?? 'any']}</span>
                </div>
                <span className="flex shrink-0">
                  {rules.length > 1 && <ReorderButtons scope="rule" id={rule.id} name={rule.keyword} index={index} count={rules.length} onMove={move} />}
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete the rule for ${rule.keyword}`} onClick={() => void remove(rule)}><Trash2 /></Button>
                </span>
              </li>
            ))}
          </ol>
        )}
        <form className="grid gap-3 border-t border-input pt-4 md:grid-cols-[1fr_1fr_8rem_auto] md:items-end" onSubmit={(event) => { event.preventDefault(); void add() }}>
          <div className="grid gap-1.5">
            <Label htmlFor="rule-keyword">Contains</Label>
            <Input id="rule-keyword" placeholder="e.g. spotify" value={keyword} onChange={(event) => { setKeyword(event.target.value); setFormError(null) }} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rule-category">Category</Label>
            <Select value={categoryId} onValueChange={(value) => { setCategoryId(value ?? ''); setFormError(null) }}>
              <SelectTrigger id="rule-category" className="w-full">
                <SelectValue>
                  {(value: string | null) => {
                    const chosen = categories.find((category) => category.id === value)
                    return chosen ? <CategoryLabel icon={chosen.icon} name={chosen.name} /> : 'Choose'
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {categories.map((category) => <SelectItem key={category.id} value={category.id}><CategoryLabel icon={category.icon} name={category.name} /></SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="rule-kind">Kind</Label>
            <Select value={kind} onValueChange={(value) => setKind(value as Kind)}>
              <SelectTrigger id="rule-kind" className="w-full"><SelectValue>{(value: Kind) => KIND_LABELS[value]}</SelectValue></SelectTrigger>
              <SelectContent>{Object.entries(KIND_LABELS).map(([value, text]) => <SelectItem key={value} value={value}>{text}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <Button type="submit" size="lg" disabled={saving}>{saving ? 'Adding…' : 'Add rule'}</Button>
        </form>
        <FormError error={formError} className="mt-0 px-0" />
      </DialogContent>
    </Dialog>
  )
}
