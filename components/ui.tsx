import type { ReactNode } from 'react'
import { LINK, type T } from '@/lib/wording'

/** The first value of a query string field, whatever shape it arrives in. */
export const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) || ''

export type Search = Promise<Record<string, string | string[] | undefined>>

/** How long a "that worked" line lasts. After this, reloading the page or passing the address on no longer shows it. */
const NOTICE_SECONDS = 90

/**
 * The code for the line to show after a form was sent, such as "checkin" or "moved".
 * The address carries the code and the moment it was made, and the code only counts while it is recent.
 */
export function doneCode(sp: Record<string, string | string[] | undefined>, now: number): string {
  const at = Number(one(sp.at))
  return at > 0 && Math.abs(now - at) <= NOTICE_SECONDS * 1000 ? one(sp.done) : ''
}

/** Shows a piece of wording, turning [words](https://address) into a link. Everything else is plain text. */
export function Words({ text }: { text: string }) {
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(LINK)) {
    const start = m.index ?? 0
    if (start > last) out.push(text.slice(last, start))
    out.push(
      <a key={start} href={m[2]}>
        {m[1]}
      </a>,
    )
    last = start + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return <>{out}</>
}

/** The line that confirms something happened, or says what went wrong. Part of the page, so it needs no JavaScript. */
export function Notice({ children, bad = false }: { children: ReactNode; bad?: boolean }) {
  return (
    <p className={bad ? 'notice bad' : 'notice'} role={bad ? 'alert' : 'status'}>
      {children}
    </p>
  )
}

export function HelpLine({ t }: { t: T }) {
  return <p className="hint">{t('helpline', { team: t('team.name'), phone: t('team.phone'), hours: t('team.hours') })}</p>
}

/** Hidden fields that tell a staff form which record it is for and how the queue was filtered. */
export function Keep({ values }: { values: Record<string, string> }) {
  return (
    <>
      {Object.entries(values).map(([name, value]) => (value ? <input key={name} type="hidden" name={name} value={value} /> : null))}
    </>
  )
}
