/**
 * The two sign-in cookies: how they are made and how they are checked.
 * No framework code in here, so the proxy, the pages and the forms all share one check.
 *
 * ql_person says which request someone has checked. It lasts 20 minutes from the last page they opened.
 * ql_staff says a member of staff has signed in. It lasts 8 hours.
 * Each value carries its own expiry time and a signature made with the server's secret key, so it cannot be
 * made up or changed. Neither cookie holds anything about the person beyond the reference number.
 */
import crypto from 'node:crypto'
import { isValidRef } from './refs'
import { keyedHash } from './secret'

export const PERSON_COOKIE = 'ql_person'
export const PERSON_MINUTES = 20
export const STAFF_COOKIE = 'ql_staff'
export const STAFF_HOURS = 8

const same = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

/* ---------- people checking a request ---------- */

/**
 * The cookie itself is kept for longer than the 20 minutes, so that when someone comes back after their time
 * is up, the service can tell them they were signed out, rather than just asking for their details again.
 * The expiry time inside the value is what counts.
 */
export const PERSON_COOKIE_HOURS = 8

export function newPersonSession(ref: string, now: number): { value: string; maxAge: number } {
  const expires = now + PERSON_MINUTES * 60_000
  return { value: `${ref}.${expires}.${keyedHash('person', `${ref}.${expires}`)}`, maxAge: PERSON_COOKIE_HOURS * 3600 }
}

export type PersonSession = { state: 'valid'; ref: string } | { state: 'expired' } | { state: 'none' }

export function readPersonSession(value: string | undefined, now: number): PersonSession {
  const [ref, exp, signature] = (value || '').split('.')
  const expires = Number(exp)
  if (!ref || !expires || !signature || !isValidRef(ref)) return { state: 'none' }
  if (!same(signature, keyedHash('person', `${ref}.${expires}`))) return { state: 'none' }
  return expires < now ? { state: 'expired' } : { state: 'valid', ref }
}

/* ---------- staff ---------- */

/** The staff pages are locked when a passcode is set. With none set they are open, which is only right for the demo. */
export const lockOn = () => !!process.env.STAFF_PASSCODE

export function newStaffSession(now: number): { value: string; maxAge: number } {
  const expires = now + STAFF_HOURS * 3_600_000
  return { value: `${expires}.${keyedHash('staff', String(expires))}`, maxAge: STAFF_HOURS * 3600 }
}

export function staffSessionValid(value: string | undefined, now: number): boolean {
  const [exp, signature] = (value || '').split('.')
  const expires = Number(exp)
  if (!expires || !signature || expires < now) return false
  return same(signature, keyedHash('staff', String(expires)))
}

export function passcodeMatches(input: string): boolean {
  const want = process.env.STAFF_PASSCODE || ''
  if (!want) return false
  const digest = (v: string) => crypto.createHash('sha256').update(v).digest()
  return crypto.timingSafeEqual(digest(input), digest(want))
}

/** Pages only staff may open, as a pattern. */
export const STAFF_ONLY = /^\/(staff|case-system)(\/|$)/

/** Only ever send people on to a staff page inside this site, whatever the address asked for. */
export function safeNext(next: unknown): string {
  const v = String(next || '')
  return /^\/(staff|case-system)(\/[\w-]*)*(\?[\w=&%.-]*)?$/.test(v) && !v.startsWith('/staff/sign-') ? v : '/staff'
}
