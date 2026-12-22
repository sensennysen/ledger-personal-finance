import { useState, type DragEvent } from 'react'
import { useFlipReorder } from '@/hooks/useFlipReorder'
import { moveAnnouncement, moveId, reorderIds } from '@/lib/reorder'
import { cn } from '@/lib/utils'

/**
 * Keeps focus on the moved row's button after React moves the row, so a keyboard user can press
 * again. At an end the button in that direction is disabled, so the other one takes focus.
 */
function refocusMove(scope: string, id: string, direction: -1 | 1) {
  requestAnimationFrame(() => {
    const pick = (dir: string) =>
      document.querySelector<HTMLButtonElement>(`[data-reorder="${scope}:${id}:${dir}"]:not(:disabled)`)
    ;(pick(direction === -1 ? 'up' : 'down') ?? pick(direction === -1 ? 'down' : 'up'))?.focus()
  })
}

/** Rows moved by dragging or with ReorderButtons (LED-240): categories, subcategories and rules. */
export function useRowReorder({
  scope,
  ids,
  enabled,
  nameOf,
  onSave,
}: {
  scope: string
  ids: string[]
  enabled: boolean
  nameOf: (id: string) => string
  onSave: (ids: string[]) => void
}) {
  const [dragged, setDragged] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const setRef = useFlipReorder(ids, enabled)

  const save = (next: string[], id: string) => {
    if (next === ids) return
    setAnnouncement(moveAnnouncement(nameOf(id), next, id))
    onSave(next)
  }
  const over = (id: string) => { if (dragged && dragged !== id) setTarget(id) }
  const end = () => { setDragged(null); setTarget(null) }

  return {
    /** For a polite live region. */
    announcement: enabled ? announcement : '',
    move: (id: string, direction: -1 | 1) => {
      save(moveId(ids, id, direction), id)
      refocusMove(scope, id, direction)
    },
    rowProps: (id: string) => enabled ? {
      ref: setRef(id),
      draggable: true,
      onDragStart: () => { setDragged(id); setTarget(null) },
      onDragEnter: () => over(id),
      onDragOver: (event: DragEvent) => { event.preventDefault(); over(id) },
      onDrop: (event: DragEvent) => {
        event.preventDefault()
        if (dragged) save(reorderIds(ids, dragged, id), dragged)
        end()
      },
      onDragEnd: end,
    } : { ref: setRef(id) },
    rowClass: (id: string) => enabled
      ? cn('reorder-motion cursor-grab', dragged === id && 'is-dragging', target === id && 'is-drop-target')
      : '',
  }
}
