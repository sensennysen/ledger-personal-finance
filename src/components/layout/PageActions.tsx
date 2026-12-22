import { useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { MOBILE_TITLE_ID, PAGE_ACTIONS_ID, PAGE_TITLE_ID } from '@/lib/pageChrome'

function useShellSlot(id: string) {
  return useSyncExternalStore(
    () => () => {},
    () => document.getElementById(id),
    () => null,
  )
}

// Renders children into the shell's row-2 action slot, so a page keeps its
// own handlers and dialog state while the buttons sit in the header. Below
// md the header row is hidden, so the actions stay inline where they were,
// unless the page only ever showed them on desktop (desktopOnly).
export function PageActions({
  children,
  desktopOnly = false,
}: {
  children: ReactNode
  desktopOnly?: boolean
}) {
  const wide = useMediaQuery('(min-width: 768px)')
  const target = useShellSlot(PAGE_ACTIONS_ID)
  if (!wide) return desktopOnly ? null : <>{children}</>
  return target ? createPortal(children, target) : null
}

/** A page's own heading, drawn where the shell draws every other page's: the title row, or the phone bar. */
export function PageTitle({ children }: { children: ReactNode }) {
  const wide = useMediaQuery('(min-width: 768px)')
  const target = useShellSlot(wide ? PAGE_TITLE_ID : MOBILE_TITLE_ID)
  return target ? createPortal(children, target) : null
}
