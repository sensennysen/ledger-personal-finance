import { useState } from 'react'
import { ListFilter, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'

export type ActivityList = 'cycle' | 'review' | 'recurring'

interface ActivityFiltersProps {
  /** Which entries the page lists: the cycle's, those waiting for review, or those that repeat. */
  list: ActivityList
  onList: (list: ActivityList) => void
  tags: string[]
  tag: string | null
  onTag: (tag: string | null) => void
  savedCount: number
  /** A filter is set, so it can be saved. */
  canSave: boolean
  onSaved: () => void
}

/** Everything that narrows Activity beyond its search and kind (LED-367): a menu on desktop, a sheet on phones. */
export function ActivityFilters({ phone, matchCount, ...props }: ActivityFiltersProps & { phone: boolean; matchCount: number }) {
  const [open, setOpen] = useState(false)
  const { list, onList, tags, tag, onTag, savedCount, canSave, onSaved } = props
  const active = (list !== 'cycle' ? 1 : 0) + (tag ? 1 : 0)
  const toggleList = (next: ActivityList) => onList(list === next ? 'cycle' : next)
  const savedLabel = canSave ? 'Save this filter' : `Saved filters (${savedCount})`
  const showSaved = canSave || savedCount > 0

  if (phone) {
    const choice = (label: string, on: boolean, run: () => void) => (
      <Button key={label} type="button" variant="outline" size="lg" aria-pressed={on} onClick={run} className={on ? 'border-primary bg-accent text-accent-foreground' : undefined}>
        {label}
      </Button>
    )
    return (
      <>
        <Button type="button" variant="outline" className="h-11" aria-haspopup="dialog" aria-label={active ? `Filters, ${active} active` : 'Filters'} onClick={() => setOpen(true)}>
          <ListFilter />Filters
        </Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh] rounded-t-xl">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription className="sr-only">Choose which entries Activity lists.</SheetDescription>
            </SheetHeader>
            <div className="space-y-5 overflow-y-auto px-4 pb-2">
              <div className="flex flex-wrap gap-2">
                {choice('Needs review', list === 'review', () => toggleList('review'))}
                {choice('Repeating', list === 'recurring', () => toggleList('recurring'))}
              </div>
              {tags.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-meta font-medium">Tags</h3>
                  <div className="flex flex-wrap gap-2">
                    {tags.map((name) => choice(`#${name}`, tag === name, () => onTag(tag === name ? null : name)))}
                  </div>
                </div>
              )}
              {showSaved && (
                <Button variant="ghost" size="lg" className="-ml-5" onClick={() => { setOpen(false); onSaved() }}>{savedLabel}</Button>
              )}
            </div>
            <SheetFooter>
              <Button size="lg" onClick={() => setOpen(false)}>Show {matchCount} {matchCount === 1 ? 'entry' : 'entries'}</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />} aria-label={active ? `Filters, ${active} active` : 'Filters'}>
        <ListFilter />Filters
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuCheckboxItem checked={list === 'review'} onCheckedChange={() => toggleList('review')} closeOnClick>Needs review</DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem checked={list === 'recurring'} onCheckedChange={() => toggleList('recurring')} closeOnClick>Repeating</DropdownMenuCheckboxItem>
        {tags.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Tags</DropdownMenuLabel>
              {tags.map((name) => (
                <DropdownMenuCheckboxItem key={name} checked={tag === name} onCheckedChange={() => onTag(tag === name ? null : name)} closeOnClick>#{name}</DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
          </>
        )}
        {showSaved && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onSaved}>{savedLabel}</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The filters in effect, each removable, so a narrowed list never looks like the whole one. */
export function ActiveFilters({ list, onList, tag, onTag }: Pick<ActivityFiltersProps, 'list' | 'onList' | 'tag' | 'onTag'>) {
  const chips = [
    list === 'review' && { label: 'Needs review', clear: () => onList('cycle') },
    list === 'recurring' && { label: 'Repeating', clear: () => onList('cycle') },
    tag && { label: `#${tag}`, clear: () => onTag(null) },
  ].filter((chip) => !!chip)
  if (chips.length === 0) return null
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Filters in effect">
      {chips.map(({ label, clear }) => (
        <li key={label}>
          <Button type="button" variant="secondary" size="sm" className="max-md:h-11 max-md:px-3.5" onClick={clear} aria-label={`Remove the ${label} filter`}>
            {label}<X />
          </Button>
        </li>
      ))}
    </ul>
  )
}
