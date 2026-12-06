/**
 * What a form needs to show again after it is sent with a mistake in it: the error messages and what was typed.
 *
 * Every form posts, then the browser is sent back to the page, which reads this from a short-lived cookie.
 * It works the same with or without JavaScript, and what someone typed never goes into a web address,
 * where it could end up in browser history or server logs. The cookie is encrypted with the server's key
 * and lasts 2 minutes.
 */
import 'server-only'
import crypto from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { serverSecret } from './secret'

export const FLASH_COOKIE = 'ql_form'
const SECONDS = 120

export interface FieldError {
  /** The id of the field to link to from the error summary. */
  href: string
  /** Which field the error belongs to. */
  field: string
  text: string
}

export interface Flash {
  form: string
  errors: FieldError[]
  values: Record<string, string>
  /** Extra things the page needs, such as which parts of a date to mark. */
  extra?: Record<string, string | number | string[]>
}

const key = () => crypto.createHash('sha256').update(Buffer.concat([Buffer.from('flash:'), serverSecret()])).digest()

export function sealFlash(flash: Flash, now = Date.now()): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify({ ...flash, exp: now + SECONDS * 1000 }), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

export function openFlash(value: string | undefined, form: string, now = Date.now()): Flash | null {
  if (!value) return null
  try {
    const raw = Buffer.from(value, 'base64url')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
    decipher.setAuthTag(raw.subarray(12, 28))
    const data = JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')) as Flash & { exp: number }
    if (data.form !== form || !(data.exp > now)) return null
    return { form: data.form, errors: data.errors ?? [], values: data.values ?? {}, extra: data.extra }
  } catch {
    return null
  }
}

export async function setFlash(flash: Flash) {
  const https = ((await headers()).get('x-forwarded-proto') || '').split(',')[0].trim() === 'https' || process.env.QUEUELESS_SECURE_COOKIES === 'on'
  ;(await cookies()).set(FLASH_COOKIE, sealFlash(flash), { httpOnly: true, sameSite: 'strict', secure: https, path: '/', maxAge: SECONDS })
}

export async function readFlash(form: string): Promise<Flash | null> {
  return openFlash((await cookies()).get(FLASH_COOKIE)?.value, form)
}

export async function clearFlash() {
  const jar = await cookies()
  if (jar.get(FLASH_COOKIE)) jar.delete(FLASH_COOKIE)
}
