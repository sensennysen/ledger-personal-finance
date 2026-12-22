import { GripVertical } from 'lucide-react'
import { ReorderButtons } from '@/components/categories/ReorderButtons'
import { CategoryIcon, IconTile } from '@/components/ui/category-icon'
import { Meter } from '@/components/ui/meter'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useRowReorder } from '@/hooks/useRowReorder'
import { shareOf } from '@/lib/categoryUsage'
import { cn, formatCurrency } from '@/lib/utils'
import type { Category } from '@/types'

export interface CategoryRow {
  category: Category
  /** Null while usage is not available: a missing figure is a dash, never zero. */
  amount: number | null
  entries: number | null
  subcategories: number
}

const OPEN = 'text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset'
const TYPE_LABELS: Record<Category['type'], string> = { expense: 'Expense', income: 'Income', both: 'Income and expense', transfer: 'Transfer' }

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** Categories by what they took this cycle (LED-370): a table from md, a list on phones. */
export function CategoryTable({ rows, total, currency, label, selectedId, onSelect }: {
  rows: CategoryRow[]
  total: number
  currency: string
  label: string
  selectedId: string | null
  onSelect: (category: Category) => void
}) {
  // The largest category fills its bar, so small ones stay readable beside it.
  const largest = Math.max(0, ...rows.map((row) => row.amount ?? 0))
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <ul aria-label={label} className="px-4 md:hidden">
        {rows.map(({ category, amount }) => {
          const share = amount ? shareOf(amount, total) : null
          return (
            <li key={category.id} className="relative flex min-h-13 items-center gap-3 border-t border-border first:border-t-0">
              <IconTile><CategoryIcon icon={category.icon} /></IconTile>
              <button type="button" onClick={() => onSelect(category)} className={cn('min-w-0 flex-1 truncate', OPEN)}>{category.name}</button>
              <span className={cn('money', !amount && 'text-muted-foreground')}>{amount === null ? '–' : formatCurrency(amount, currency)}</span>
              <span className="money w-9 text-right text-meta text-muted-foreground">{share === null ? '–' : `${share}%`}</span>
            </li>
          )
        })}
      </ul>
      <div className="max-md:hidden">
        <Table aria-label={label} className="table-fixed [&_tbody_td]:h-12">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[42%]">Category</TableHead>
              <TableHead className="w-[17%] text-right">This cycle</TableHead>
              <TableHead className="pl-8">Share</TableHead>
              <TableHead className="w-24 text-right">Entries</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ category, amount, entries, subcategories }) => {
              const share = amount ? shareOf(amount, total) : null
              const selected = selectedId === category.id
              return (
                <TableRow key={category.id} className={cn('relative', selected && 'bg-background')}>
                  <TableCell>
                    <span className="flex min-w-0 items-center gap-3">
                      <IconTile><CategoryIcon icon={category.icon} /></IconTile>
                      <button type="button" aria-current={selected || undefined} onClick={() => onSelect(category)} className={cn('truncate', selected && 'font-medium', OPEN)}>{category.name}</button>
                      {subcategories > 0 && <span className="shrink-0 text-meta text-muted-foreground">{plural(subcategories, 'subcategory', 'subcategories')}</span>}
                    </span>
                  </TableCell>
                  <TableCell className={cn('money text-right', !amount && 'text-muted-foreground')}>{amount === null ? '–' : formatCurrency(amount, currency)}</TableCell>
                  <TableCell className="pl-8">
                    {amount !== null && amount > 0 && share !== null && (
                      <span className="flex items-center gap-3">
                        <Meter className="flex-1" value={(amount / largest) * 100} label={`${category.name}: ${share}% of the total`} />
                        <span aria-hidden className="money w-9 text-right text-meta text-ink-2">{share}%</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="money text-right text-ink-2">{entries ?? '–'}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
          {total > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <TableCell className="text-right"><span className="money total-rule inline-block">{formatCurrency(total, currency)}</span></TableCell>
                <TableCell colSpan={2} />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
    </div>
  )
}

/** Categories no transaction has used. */
export function UnusedCategories({ categories, selectedId, onSelect }: {
  categories: Category[]
  selectedId: string | null
  onSelect: (category: Category) => void
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <p className="border-b border-border px-4 py-3 text-ink-2 md:px-6">No transaction uses these, so deleting one changes nothing else</p>
      <ul aria-label="Unused categories">
        {categories.map((category) => (
          <li key={category.id} className={cn('relative flex min-h-13 items-center gap-3 border-t border-border px-4 first:border-t-0 hover:bg-background md:px-6', selectedId === category.id && 'bg-background')}>
            <IconTile><CategoryIcon icon={category.icon} /></IconTile>
            <button type="button" aria-current={selectedId === category.id || undefined} onClick={() => onSelect(category)} className={cn('min-w-0 flex-1 truncate', OPEN)}>{category.name}</button>
            <span className="text-meta text-muted-foreground">{TYPE_LABELS[category.type]}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The saved order, the one pickers list categories in: rows are dragged or moved with the arrows. */
export function CategoryOrder({ categories, onSave }: { categories: Category[]; onSave: (ids: string[]) => void }) {
  const { rowProps, rowClass, move, announcement } = useRowReorder({
    scope: 'category',
    ids: categories.map((category) => category.id),
    enabled: true,
    nameOf: (id) => categories.find((category) => category.id === id)?.name ?? 'Category',
    onSave,
  })
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <p className="border-b border-border px-4 py-3 text-ink-2 md:px-6">Menus list categories in this order</p>
      <div className="sr-only" aria-live="polite">{announcement}</div>
      <ul aria-label="Category order">
        {categories.map((category, index) => (
          <li key={category.id} {...rowProps(category.id)} className={cn('flex min-h-12 items-center gap-3 border-t border-border bg-card px-4 first:border-t-0 md:px-6', rowClass(category.id))}>
            <GripVertical className="reorder-handle size-4 shrink-0 text-muted-foreground" aria-hidden />
            <CategoryIcon icon={category.icon} />
            <span className="min-w-0 flex-1 truncate">{category.name}</span>
            <ReorderButtons scope="category" id={category.id} name={category.name} index={index} count={categories.length} onMove={move} />
          </li>
        ))}
      </ul>
    </div>
  )
}
