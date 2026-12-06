/**
 * Signing in, for staff and for people checking a request.
 *
 * Staff: one shared passcode, set with STAFF_PASSCODE, enough to keep the public out of a pilot.
 * Live use needs named staff accounts, ideally through the council's own sign-in.
 *
 * People: once their reference and date of birth match, a cookie remembers which request they checked
 * for 20 minutes from the last page they opened. Nothing else about them is kept in the cookie.
 */
import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { PERSON_COOKIE, STAFF_COOKIE, lockOn, newPersonSession, newStaffSession, readPersonSession, staffSessionValid } from './session'

export { lockOn, passcodeMatches, safeNext } from './session'

async function secure(): Promise<boolean> {
  /* Over HTTPS the cookie is marked Secure. Over plain HTTP, which only happens on a developer's own machine, it cannot be. */
  return ((await headers()).get('x-forwarded-proto') || '').split(',')[0].trim() === 'https' || process.env.QUEUELESS_SECURE_COOKIES === 'on'
}

/* ---------- staff ---------- */

export async function isStaff(): Promise<boolean> {
  /* Nothing about who is signed in may be worked out ahead of a real request, so wait for one. */
  await connection()
  if (!lockOn()) return true
  return staffSessionValid((await cookies()).get(STAFF_COOKIE)?.value, Date.now())
}

/** For staff pages: the proxy has already sent anyone not signed in to the sign-in page. This is the second lock on the same door. */
export async function requireStaff(next = '/staff') {
  if (!(await isStaff())) redirect(`/staff/sign-in?next=${encodeURIComponent(next)}`)
}

export async function startStaffSession() {
  const s = newStaffSession(Date.now())
  ;(await cookies()).set(STAFF_COOKIE, s.value, { httpOnly: true, sameSite: 'strict', secure: await secure(), path: '/', maxAge: s.maxAge })
}

export async function endStaffSession() {
  ;(await cookies()).delete(STAFF_COOKIE)
}

/* ---------- people ---------- */

/** The reference someone has checked, or null if they have not, or their 20 minutes are up. */
export async function personRef(): Promise<string | null> {
  await connection()
  const s = readPersonSession((await cookies()).get(PERSON_COOKIE)?.value, Date.now())
  return s.state === 'valid' ? s.ref : null
}

/** For the request pages. The proxy has already checked, so this only matters if it was bypassed. */
export async function requirePerson(): Promise<string> {
  const ref = await personRef()
  if (!ref) redirect('/check')
  return ref
}

export async function startPersonSession(ref: string) {
  const s = newPersonSession(ref, Date.now())
  ;(await cookies()).set(PERSON_COOKIE, s.value, { httpOnly: true, sameSite: 'strict', secure: await secure(), path: '/', maxAge: s.maxAge })
}

export async function endPersonSession() {
  ;(await cookies()).delete(PERSON_COOKIE)
}

/** The address of whoever is calling, as the proxy in front of the server reports it. */
export async function caller(): Promise<string> {
  const h = await headers()
  const real = (h.get('x-real-ip') || '').trim()
  const chain = (h.get('x-forwarded-for') || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  /* The last address in the chain is the one the nearest proxy saw, which a caller cannot make up. */
  return (real || chain[chain.length - 1] || 'local').slice(0, 64)
}
