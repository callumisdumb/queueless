'use client'

/**
 * The only JavaScript the pages add for themselves. With JavaScript off, every page still works:
 * it just does not refresh by itself, and every link and form loads a whole new page.
 */
import { useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState, useTransition } from 'react'

/** Set once a page with something on it has been left without a full page load. The sign-in screen looks at it. */
let leftAPage = false

/**
 * Makes sure a page that is no longer on screen is really gone, and that a page you come back to is up to date.
 *
 * Next.js keeps the last few pages in the document, hidden, so that going back is instant. For this site that
 * is the wrong trade: a hidden page would leave someone's details sitting in the document after you have moved on,
 * repeat the ids that labels and the skip link rely on, and show an out-of-date record on the way back.
 * So the moment a page is hidden its content is removed, and when it is shown again it stays blank
 * until the server has sent a fresh copy.
 *
 * `empty` marks a page that shows nothing about anyone, which is only the sign-in screen.
 */
export function Fresh({ empty = false, children }: { empty?: boolean; children: ReactNode }) {
  const router = useRouter()
  const [away, setAway] = useState(false)
  const [loading, startLoading] = useTransition()
  const onScreen = useRef(false)
  const wasAway = useRef(false)

  useLayoutEffect(() => {
    onScreen.current = true
    if (wasAway.current) {
      wasAway.current = false
      startLoading(() => {
        setAway(false)
        router.refresh()
      })
    }
    return () => {
      onScreen.current = false
      /* In development React runs this once as a rehearsal and sets up again straight away. Waiting a beat tells the two apart. */
      queueMicrotask(() => {
        if (onScreen.current) return
        if (!empty) leftAPage = true
        wasAway.current = true
        setAway(true)
      })
    }
  }, [router, empty])

  return away || loading ? null : children
}

/** Fetches fresh data every so often while the tab is in view, unless someone is in the middle of typing. */
export function AutoRefresh({ seconds = 30 }: { seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    const timer = window.setInterval(() => {
      const el = document.activeElement
      const typing = !!el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
      if (document.visibilityState === 'visible' && !typing) router.refresh()
    }, seconds * 1000)
    return () => window.clearInterval(timer)
  }, [router, seconds])
  return null
}

/**
 * Makes the sign-in screen start from a clean page. If the browser got here by moving on from another page
 * without a full load, which is what happens when a sign-in runs out while a staff page is open, this reloads once
 * so that nothing from the earlier pages is left in the browser's memory. A wrong passcode does not cause a reload,
 * because the page being left then is the sign-in screen itself.
 */
export function CleanStart() {
  useEffect(() => {
    if (leftAPage) window.location.reload()
  }, [])
  return null
}
