import { Merge, Pencil, Trash2 } from 'lucide-react'
import { SubcategoryList } from '@/components/categories/SubcategoryList'
import { Button } from '@/components/ui/button'
import { CategoryIcon, IconTile } from '@/components/ui/category-icon'
import { SkeletonText } from '@/components/ui/skeleton'
import type { TransactionRule } from '@/hooks/useTransactionRules'
import { shareOf, type CategoryUsageRow, type Sides } from '@/lib/categoryUsage'
import { formatCurrency } from '@/lib/utils'
import type { Category } from '@/types'

const TYPE_LABELS: Record<Category['type'], string> = { expense: 'Expense', income: 'Income', both: 'Income and expense', transfer: 'Transfer' }

/** Everything about one category and everything done to it: beside the table from xl, in a sheet below that. */
export function CategoryDetail({
  category,
  row,
  side,
  total,
  currency,
  rules,
  rulesLoading,
  rulesError,
  heading: Heading = 'h2',
  onEdit,
  onAllRules,
  onMerge,
  onDelete,
}: {
  category: Category
  /** Null while usage is not available: figures show a dash, never zero. */
  row: CategoryUsageRow | null
  side: keyof Sides
  total: number
  currency: string
  rules: TransactionRule[]
  rulesLoading: boolean
  rulesError: string | null
  /** A sheet has its own title component. */
  heading?: React.ElementType
  onEdit: () => void
  onAllRules: () => void
  /** Omitted when no other category can take this one's transactions. */
  onMerge?: () => void
  onDelete: () => void
}) {
  const share = row && row.spend[side] > 0 ? shareOf(row.spend[side], total) : null
  const own = rules.filter((rule) => rule.category_id === category.id)
  return (
    <div className="divide-y divide-border [&>*]:py-4 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
      <div className="flex items-center gap-3">
        <IconTile className="size-10 [&_svg]:size-4.5"><CategoryIcon icon={category.icon} /></IconTile>
        <div className="min-w-0 flex-1">
          <Heading className="truncate text-title font-medium">{category.name}</Heading>
          <p className="text-meta text-muted-foreground">{TYPE_LABELS[category.type]}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label={`Edit ${category.name}`} onClick={onEdit}><Pencil /></Button>
      </div>
      <div>
        <p className="text-meta text-muted-foreground">This cycle</p>
        <p className="money money-display mt-1 text-figure leading-9 font-medium">{row ? formatCurrency(row.spend[side], currency) : '–'}</p>
        <p className="mt-1 text-meta text-ink-2">
          {row
            ? [share !== null && `${share}% of ${side === 'income' ? 'income' : 'spending'}`, `${row.txCount} ${row.txCount === 1 ? 'transaction' : 'transactions'} in all`].filter(Boolean).join(', ')
            : 'Usage is not available right now'}
        </p>
      </div>
      <SubcategoryList category={category} spendBySub={row ? row.bySubcategory : null} side={side} currency={currency} />
      <section aria-labelledby="category-rules-heading">
        <div className="flex min-h-7 items-center justify-between gap-3">
          <h3 id="category-rules-heading" className="font-medium">Rules</h3>
          <Button variant="link" size="sm" className="px-0" onClick={onAllRules}>All rules</Button>
        </div>
        {rulesError ? (
          <p className="text-meta text-expense">{rulesError}</p>
        ) : rulesLoading ? (
          <p className="text-meta" aria-busy="true"><SkeletonText className="w-48" /></p>
        ) : own.length === 0 ? (
          <p className="text-meta text-ink-2">No rule sorts transactions into this category</p>
        ) : (
          <p className="text-meta text-ink-2">
            Descriptions with {own.map((rule, index) => (
              <span key={rule.id}>{index > 0 && (index === own.length - 1 ? ' or ' : ', ')}<span className="money text-foreground">{rule.keyword}</span></span>
            ))}
          </p>
        )}
      </section>
      <div className="flex flex-wrap gap-2">
        {onMerge && <Button variant="outline" onClick={onMerge}><Merge />Merge into another</Button>}
        <Button variant="ghost" onClick={onDelete}><Trash2 />Delete</Button>
      </div>
    </div>
  )
}
