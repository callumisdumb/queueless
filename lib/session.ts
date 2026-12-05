/**
 * The staff sign-in cookie: how it is made and how it is checked.
 * No framework code in here, so the proxy, the pages and the forms can all share one check.
 */
import crypto from 'node:crypto'

export const SESSION_COOKIE = 'ql_staff'
export const SESSION_HOURS = 8

/** The staff pages are locked when a passcode is set. With none set they are open, which is only right for the demo. */
export const lockOn = () => !!process.env.STAFF_PASSCODE

const digest = (value: string) => crypto.createHash('sha256').update(value).digest()
const secret = () => digest(`queueless-session:${process.env.SESSION_SECRET || process.env.STAFF_PASSCODE || ''}`)
const sign = (expires: number) => crypto.createHmac('sha256', secret()).update(`staff.${expires}`).digest('base64url')

/** The value to put in the cookie: when it runs out, and a signature only this server can make. */
export function newSession(now: number): { value: string; expires: number } {
  const expires = now + SESSION_HOURS * 3_600_000
  return { value: `${expires}.${sign(expires)}`, expires }
}

export function sessionIsValid(value: string | undefined, now: number): boolean {
  const [exp, signature] = (value || '').split('.')
  const expires = Number(exp)
  if (!expires || !signature || expires < now) return false
  const want = Buffer.from(sign(expires))
  const got = Buffer.from(signature)
  return got.length === want.length && crypto.timingSafeEqual(got, want)
}

export function passcodeMatches(input: string): boolean {
  const want = process.env.STAFF_PASSCODE || ''
  if (!want) return false
  return crypto.timingSafeEqual(digest(input), digest(want))
}

/** Only ever send people on to a staff page inside this site, whatever the address asked for. */
export function safeNext(next: unknown): string {
  const v = String(next || '')
  return /^\/(staff|link|wording)(\?[\w=&%.-]*)?$/.test(v) ? v : '/staff'
}
