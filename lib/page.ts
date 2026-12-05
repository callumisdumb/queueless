/**
 * What every page needs before it renders: a real request (never a build-time guess), the demo made ready,
 * the wording, and the time.
 */
import 'server-only'
import { connection } from 'next/server'
import { ensureReady } from './ready'
import { today, words } from './service'
import type { T } from './wording'

export async function setup() {
  await connection()
  const now = Date.now()
  ensureReady(now)
  const { t, overrides, base } = words()
  return { t, overrides, base, now, today: today(now) }
}

/** The text in the browser tab: "Error: " first when the page shows an error, then the page, then the service. */
export const pageTitle = (t: T, page: string, error = false) => `${error ? `${t('errorPrefix')} ` : ''}${page} - ${t('service.name')}`

/** The first value of a query string field, whatever shape it arrives in. */
export const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) || ''

export type Search = Promise<Record<string, string | string[] | undefined>>

/** How long a "that worked" banner lasts. After this, reloading the page or passing the address on no longer shows it. */
const NOTICE_SECONDS = 90

/** The code for the banner to show after a form was sent. The address carries the code and the moment it was made. */
export function recent(sp: Record<string, string | string[] | undefined>, now: number, field = 'sent'): string {
  const at = Number(one(sp.at))
  return at > 0 && Math.abs(now - at) <= NOTICE_SECONDS * 1000 ? one(sp[field]) : ''
}

/** The part of an address that says what just happened and when. */
export const said = (code: string, field = 'sent') => `${field}=${encodeURIComponent(code)}&at=${Date.now()}`
