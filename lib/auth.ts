/**
 * The lock on the staff pages. Set STAFF_PASSCODE to switch it on.
 * With no passcode set the staff pages are open, which is only right for the demo.
 *
 * This is one shared passcode, enough to keep the public out of a pilot.
 * Live use needs named staff accounts, ideally the council's own sign-in.
 */
import 'server-only'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { SESSION_COOKIE, SESSION_HOURS, lockOn, newSession, sessionIsValid } from './session'

export { lockOn, passcodeMatches, safeNext } from './session'

const MAX_TRIES = 5
const LOCKOUT_MINUTES = 10

export async function isStaff(): Promise<boolean> {
  /* Nothing about who is signed in may be worked out ahead of a real request, so wait for one. */
  await connection()
  if (!lockOn()) return true
  return sessionIsValid((await cookies()).get(SESSION_COOKIE)?.value, Date.now())
}

/**
 * For pages: sends anyone who is not signed in to the sign-in page.
 * The proxy has already done this with a proper redirect before the page starts. This is the second lock on the same door.
 */
export async function requireStaff(next = '/staff') {
  if (!(await isStaff())) redirect(`/staff/sign-in?next=${encodeURIComponent(next)}`)
}

export async function startSession() {
  const session = newSession(Date.now())
  /* Over HTTPS the cookie is marked Secure. Over plain HTTP, which only happens on a developer's own machine, it cannot be. */
  const https = ((await headers()).get('x-forwarded-proto') || '').split(',')[0].trim() === 'https'
  ;(await cookies()).set(SESSION_COOKIE, session.value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: https,
    path: '/',
    maxAge: SESSION_HOURS * 3600,
  })
}

export async function endSession() {
  ;(await cookies()).delete(SESSION_COOKIE)
}

/*
 * A brake on guessing. Each caller gets five tries, then waits ten minutes. Because the caller's address comes from
 * a header the hosting proxy sets, there is a second brake that does not depend on it: once there have been a hundred
 * wrong tries from anyone inside ten minutes, sign-in pauses for everyone until the ten minutes are up.
 * Both live in memory, so they reset when the server restarts.
 */
const MAX_TRIES_ALL = 100
const tries = new Map<string, { count: number; until: number }>()
let everyone = { count: 0, until: 0 }

/** The address of whoever is calling, as the proxy in front of the server reports it. */
export async function caller(): Promise<string> {
  const h = await headers()
  const real = (h.get('x-real-ip') || '').trim()
  const chain = (h.get('x-forwarded-for') || '').split(',').map((part) => part.trim()).filter(Boolean)
  /* The last address in the chain is the one the nearest proxy saw, which a caller cannot make up. */
  return (real || chain[chain.length - 1] || 'local').slice(0, 64)
}

export function lockedOut(who: string): boolean {
  const now = Date.now()
  if (everyone.until > now && everyone.count >= MAX_TRIES_ALL) return true
  const t = tries.get(who)
  if (!t) return false
  if (t.until < now) {
    tries.delete(who)
    return false
  }
  return t.count >= MAX_TRIES
}

export function noteFailure(who: string) {
  const now = Date.now()
  const until = now + LOCKOUT_MINUTES * 60_000
  everyone = everyone.until > now ? { count: everyone.count + 1, until: everyone.until } : { count: 1, until }
  if (tries.size > 5000) for (const [key, t] of tries) if (t.until < now) tries.delete(key)
  if (tries.size > 5000) tries.clear()
  const t = tries.get(who)
  tries.set(who, { count: (t && t.until > now ? t.count : 0) + 1, until })
}

export const clearFailures = (who: string) => tries.delete(who)
