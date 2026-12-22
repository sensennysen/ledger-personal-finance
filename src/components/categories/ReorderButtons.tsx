import { ArrowDown, ArrowUp } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Moves a row without dragging it, at every width and with the keyboard. */
export function ReorderButtons({ scope, id, name, index, count, onMove }: {
  scope: string
  id: string
  name: string
  index: number
  count: number
  onMove: (id: string, direction: -1 | 1) => void
}) {
  return (
    <span className="inline-flex shrink-0">
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} up`} data-reorder={`${scope}:${id}:up`} disabled={index === 0} onClick={() => onMove(id, -1)}>
        <ArrowUp />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Move ${name} down`} data-reorder={`${scope}:${id}:down`} disabled={index === count - 1} onClick={() => onMove(id, 1)}>
        <ArrowDown />
      </Button>
    </span>
  )
}
