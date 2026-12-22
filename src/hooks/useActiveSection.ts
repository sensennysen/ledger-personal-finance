import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Which section of a long page the reader is in, for the list beside it. `pin` names the section a link
 * just jumped to: near the end of a page the jump cannot bring it to the top, so its position would
 * point at the one before.
 */
export function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState(ids[0])
  const pinned = useRef(false)
  const key = ids.join(' ')

  useEffect(() => {
    // The app scrolls inside its main region; public pages scroll the window.
    const scroller: HTMLElement | Window = document.getElementById('main') ?? window
    const update = () => {
      if (pinned.current) {
        pinned.current = false
        return
      }
      const list = key.split(' ')
      const passed = list.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 200)
      setActive(passed.at(-1) ?? list[0])
    }
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [key])

  const pin = useCallback((id: string) => {
    pinned.current = true
    setActive(id)
    // A jump that moves nothing sends no scroll event to clear the pin.
    setTimeout(() => { pinned.current = false }, 200)
  }, [])

  return { active, pin }
}
