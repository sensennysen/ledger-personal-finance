import type { ReactNode } from 'react'
import { ArrowDown10, ArrowDownWideNarrow, ArrowUp01, ArrowUpNarrowWide, CalendarDays, ChevronDown, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatNet } from '@/lib/formatNet'
import { monthName, type MonthNet } from '@/lib/monthJump'
import type { ActivitySort } from '@/lib/transactionWindow'
import { cn } from '@/lib/utils'

const TYPES = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
  { value: 'transfer', label: 'Transfer' },
]

const SORTS: Record<ActivitySort, { label: string; icon: typeof ArrowDownWideNarrow }> = {
  newest: { label: 'Newest first', icon: ArrowDownWideNarrow },
  oldest: { label: 'Oldest first', icon: ArrowUpNarrowWide },
  largest: { label: 'Largest first', icon: ArrowDown10 },
  smallest: { label: 'Smallest first', icon: ArrowUp01 },
}

/** The one row of controls over a list of entries (LED-367): search, kind, then what each page adds. */
export function EntryToolbar({
  search,
  onSearch,
  searchLabel = 'Search transactions',
  type,
  onType,
  phone,
  children,
  end,
}: {
  search: string
  onSearch: (search: string) => void
  searchLabel?: string
  type: string
  onType: (type: string) => void
  phone: boolean
  /** Filters and sort, beside the kinds. */
  children?: ReactNode
  /** Quiet tools at the far end, on desktop. */
  end?: ReactNode
}) {
  const field = (
    <div className={cn('relative', phone ? 'w-full' : 'w-full max-w-70 min-w-44 flex-1')}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        type="search"
        placeholder={searchLabel}
        aria-label={searchLabel}
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        className={cn('pl-10', !phone && 'h-(--control-h)')}
      />
    </div>
  )
  if (phone) {
    return (
      <div className="space-y-3">
        {field}
        <div className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 py-0.5">
          <div role="group" aria-label="Transaction type" className="flex gap-2">
            {TYPES.map(({ value, label }) => (
              <Button
                key={value}
                type="button"
                variant="outline"
                aria-pressed={type === value}
                onClick={() => onType(value)}
                className={cn('h-11', type === value && 'border-primary bg-accent text-accent-foreground hover:bg-accent')}
              >
                {label}
              </Button>
            ))}
          </div>
          {children}
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {field}
      <Tabs value={type} onValueChange={onType}>
        <TabsList aria-label="Transaction type">
          {TYPES.map(({ value, label }) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
      {children}
      {end && <div className="ml-auto flex items-center gap-1">{end}</div>}
    </div>
  )
}

export function SortItems({ sort, options, onSort }: { sort: ActivitySort; options: readonly ActivitySort[]; onSort: (sort: ActivitySort) => void }) {
  return (
    <DropdownMenuRadioGroup value={sort} onValueChange={(value) => onSort(value as ActivitySort)}>
      {options.map((option) => {
        const { label, icon: Icon } = SORTS[option]
        return (
          <DropdownMenuRadioItem key={option} value={option} closeOnClick>
            <Icon className="text-muted-foreground" />{label}
          </DropdownMenuRadioItem>
        )
      })}
    </DropdownMenuRadioGroup>
  )
}

export function SortMenu({ sort, options, onSort }: { sort: ActivitySort; options: readonly ActivitySort[]; onSort: (sort: ActivitySort) => void }) {
  const { label, icon: Icon } = SORTS[sort]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />} aria-label={`Sorted ${label.toLowerCase()}, change sort`}>
        <Icon />{label}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-44"><SortItems sort={sort} options={options} onSort={onSort} /></DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Row height, day totals and selecting: how the list is drawn, not what is in it. */
export function ViewMenu({
  density,
  onDensity,
  dayTotals,
  onDayTotals,
  selecting,
  onSelecting,
  children,
}: {
  density: 'comfortable' | 'compact'
  onDensity: (density: 'comfortable' | 'compact') => void
  dayTotals: boolean
  onDayTotals: (on: boolean) => void
  selecting?: boolean
  onSelecting?: () => void
  /** The sort, on pages whose toolbar has no room for its own button. */
  children?: ReactNode
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" />} aria-label="Change how the list looks">
        {density === 'compact' ? 'Compact' : 'Comfortable'}<ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {children && <>{children}<DropdownMenuSeparator /></>}
        <DropdownMenuGroup>
          <DropdownMenuLabel>Rows</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={density} onValueChange={(value) => onDensity(value as typeof density)}>
            <DropdownMenuRadioItem value="compact" closeOnClick>Compact</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="comfortable" closeOnClick>Comfortable</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={dayTotals} onCheckedChange={onDayTotals} closeOnClick>Daily totals</DropdownMenuCheckboxItem>
        {onSelecting && (
          <DropdownMenuCheckboxItem checked={!!selecting} onCheckedChange={onSelecting} closeOnClick>Select entries</DropdownMenuCheckboxItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One month of an account's history, or all of it. Each month carries its net. */
export function MonthMenu({ months, value, onPick, phone }: { months: MonthNet[]; value: string | null; onPick: (month: string | null) => void; phone: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className={phone ? 'h-11' : undefined} />} aria-label={`Showing ${value ? monthName(value) : 'all months'}, change month`}>
        <CalendarDays />{value ? monthName(value) : 'All months'}
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-96 w-64">
        <DropdownMenuRadioGroup value={value ?? 'all'} onValueChange={(next) => onPick(next === 'all' ? null : next as string)}>
          <DropdownMenuRadioItem value="all" closeOnClick>All months</DropdownMenuRadioItem>
          <DropdownMenuSeparator />
          {months.filter((month) => month.count > 0).map((month) => (
            <DropdownMenuRadioItem key={month.key} value={month.key} closeOnClick>
              <span className="flex-1">{monthName(month.key)}</span>
              <span className="money text-xs text-muted-foreground">{formatNet(month.net)}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
