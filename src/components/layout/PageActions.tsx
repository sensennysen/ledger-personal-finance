import { useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { MOBILE_TITLE_ID, MOBILE_TOOLS_ID, PAGE_ACTIONS_ID, PAGE_NOTE_ID, PAGE_SWITCH_ID, PAGE_TITLE_ID } from '@/lib/pageChrome'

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

/** The switch between a page's views: beside the heading on desktop, on its own line on phones. */
export function PageSwitch({ children }: { children: ReactNode }) {
  const wide = useMediaQuery('(min-width: 768px)')
  const target = useShellSlot(PAGE_SWITCH_ID)
  if (!wide) return <>{children}</>
  return target ? createPortal(children, target) : null
}

/** Icon buttons for the phone bar, beside Search. Nothing from md, where PageActions has the room. */
export function PhoneActions({ children }: { children: ReactNode }) {
  const wide = useMediaQuery('(min-width: 768px)')
  const target = useShellSlot(MOBILE_TOOLS_ID)
  return !wide && target ? createPortal(children, target) : null
}

/** One quiet line under the page's heading; phones do without it. */
export function PageNote({ children }: { children: ReactNode }) {
  const wide = useMediaQuery('(min-width: 768px)')
  const target = useShellSlot(PAGE_NOTE_ID)
  return wide && target ? createPortal(children, target) : null
}
