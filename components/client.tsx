'use client'

/**
 * The only JavaScript the pages add for themselves. With JavaScript off, every page still works:
 * the error summary is not focused for you, and the character count shows the limit instead of counting.
 */
import { useRouter } from 'next/navigation'
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition } from 'react'

/** Set once a page with something on it has been left without a full page load. The sign-in screen looks at it. */
let leftAPage = false

/**
 * Makes sure a page that is no longer on screen is really gone, and that a page you come back to is up to date.
 *
 * Next.js keeps the last few pages in the document, hidden, so that going back is instant. For this service that
 * is the wrong trade: a hidden page would leave someone's details sitting in the document after they have moved on,
 * repeat the ids that labels and the skip link rely on, and show an out-of-date page on the way back.
 * So the moment a page is hidden its content is removed, and when it is shown again it stays blank
 * until the server has sent a fresh copy.
 *
 * `empty` marks a page that shows nothing about anyone, such as a sign-in page.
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

/**
 * Makes the staff sign-in page start from a clean page. If the browser got here by moving on from another page
 * without a full load, which is what happens when a sign-in runs out while a staff page is open, this reloads once
 * so that nothing from the earlier pages is left in the browser's memory.
 */
export function CleanStart() {
  useEffect(() => {
    if (leftAPage) window.location.reload()
  }, [])
  return null
}

/**
 * A box that moves keyboard focus to itself when it appears, as GOV.UK Frontend does for the error summary
 * and for a success banner, so screen reader users hear it straight away.
 */
export function FocusOnMount({ children, className, role, ...rest }: { children: ReactNode; className: string; role?: string; 'aria-labelledby'?: string; 'data-module'?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.focus()
    /* Once focus moves on, the box no longer needs to take it. */
    const leave = () => el.removeAttribute('tabindex')
    el.addEventListener('blur', leave, { once: true })
    return () => el.removeEventListener('blur', leave)
  }, [])
  return (
    <div ref={ref} className={className} role={role} tabIndex={-1} {...rest}>
      {children}
    </div>
  )
}

const noSubscribe = () => () => {}

const fill = (template: string, n: number, max: number) => template.replace('{n}', String(n)).replace('{max}', String(max))

/**
 * A textarea with a character count, using the GOV.UK character count markup.
 * Without JavaScript it shows the limit. With JavaScript it counts as you type, and tells screen reader users
 * the count once they pause, so they are not interrupted after every key.
 */
export function CharacterCount({
  id,
  label,
  hint,
  error,
  errorPrefix,
  max,
  value = '',
  rows = 5,
  size = 'm',
  messages,
}: {
  id: string
  label: string
  hint?: string
  error?: string
  errorPrefix: string
  max: number
  value?: string
  rows?: number
  size?: 's' | 'm' | 'l'
  messages: { max: string; left: string; over: string }
}) {
  /* False on the server and while the page first loads, so the page starts out the same as it would without JavaScript. */
  const live = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
  const [typed, setTyped] = useState(value.length)
  const [spoken, setSpoken] = useState('')
  const timer = useRef<number | undefined>(undefined)
  const length = live ? typed : null

  const message = (n: number) => (n > max ? fill(messages.over, n - max, max) : fill(messages.left, max - n, max))

  useEffect(() => {
    const pending = timer
    return () => window.clearTimeout(pending.current)
  }, [])

  const over = length !== null && length > max
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : '', `${id}-info`].filter(Boolean).join(' ')
  return (
    <div className={`govuk-form-group govuk-character-count${error ? ' govuk-form-group--error' : ''}`} data-module="govuk-character-count" data-maxlength={max}>
      <label className={`govuk-label govuk-label--${size}`} htmlFor={id}>
        {label}
      </label>
      {hint ? (
        <div id={`${id}-hint`} className="govuk-hint">
          {hint}
        </div>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="govuk-error-message">
          <span className="govuk-visually-hidden">{errorPrefix}</span> {error}
        </p>
      ) : null}
      <textarea
        className={`govuk-textarea govuk-js-character-count${error || over ? ' govuk-textarea--error' : ''}`}
        id={id}
        name={id}
        rows={rows}
        defaultValue={value}
        aria-describedby={describedBy}
        onInput={(e) => {
          const n = e.currentTarget.value.length
          setTyped(n)
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setSpoken(message(n)), 1000)
        }}
      />
      {length === null ? (
        <div id={`${id}-info`} className="govuk-hint govuk-character-count__message">
          {fill(messages.max, 0, max)}
        </div>
      ) : (
        <>
          <div id={`${id}-info`} className="govuk-visually-hidden">
            {fill(messages.max, 0, max)}
          </div>
          <div className={`govuk-character-count__message ${over ? 'govuk-error-message' : 'govuk-hint'}`} aria-hidden="true">
            {message(length)}
          </div>
          <div className="govuk-character-count__sr-status govuk-visually-hidden" aria-live="polite">
            {spoken}
          </div>
        </>
      )}
    </div>
  )
}
