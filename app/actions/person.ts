'use server'

/**
 * The forms people use. Each is an ordinary HTML form, so it works with JavaScript switched off, and each ends
 * by sending the browser to a page. A form with a mistake in it goes back to its page, and the page shows the
 * errors and what was typed. What was typed never goes into a web address.
 */
import { redirect } from 'next/navigation'
import { caller, personRef, startPersonSession } from '@/lib/auth'
import { checkDetails } from '@/lib/check'
import { sendMessage } from '@/lib/connector'
import { type FieldError, clearFlash, setFlash } from '@/lib/flash'
import { said } from '@/lib/page'
import { ensureReady } from '@/lib/ready'
import { words } from '@/lib/service'
import { MAX_MESSAGE, type MessageKind } from '@/lib/types'

const text = (form: FormData, name: string) => String(form.get(name) ?? '')

/** Keeps a typed value short enough to fit in the cookie that carries it back to the page. */
function clip(value: string, bytes = 1500): string {
  let out = value.slice(0, bytes)
  while (Buffer.byteLength(out, 'utf8') > bytes) out = out.slice(0, -10)
  return out
}

async function signedIn(): Promise<string> {
  const ref = await personRef()
  if (!ref) redirect('/check')
  return ref
}

/** Where to go after a message: the request page, with a success banner only if the message really went. */
function after(result: ReturnType<typeof sendMessage>, kind: MessageKind): never {
  redirect(result === 'sent' || result === 'repeat' ? `/status?${said(kind)}` : '/status')
}

export async function checkAction(form: FormData) {
  ensureReady()
  const { t } = words()
  const input = { ref: text(form, 'ref'), day: text(form, 'dob-day'), month: text(form, 'dob-month'), year: text(form, 'dob-year') }
  const result = checkDetails(input, await caller(), t)
  if (result.kind === 'locked') {
    await clearFlash()
    redirect('/check/locked')
  }
  if (result.kind === 'errors') {
    const dobHref = `dob-${result.dobParts[0] ?? 'day'}`
    const errors: FieldError[] = result.errors.map((e) => ({ field: e.field, text: e.text, href: e.field === 'ref' ? 'ref' : dobHref }))
    await setFlash({
      form: 'check',
      errors,
      values: { ref: clip(input.ref, 40), day: clip(input.day, 10), month: clip(input.month, 12), year: clip(input.year, 10) },
      extra: { dobParts: result.dobParts, triesLeft: result.triesLeft ?? 0 },
    })
    redirect('/check')
  }
  await clearFlash()
  await startPersonSession(result.ref)
  redirect('/status')
}

const ANSWERS: Record<string, MessageKind> = { yes: 'checkin-yes', no: 'checkin-no', unsure: 'checkin-unsure' }

export async function stillNeededAction(form: FormData) {
  const ref = await signedIn()
  const { t } = words()
  const kind = ANSWERS[text(form, 'still')]
  if (!kind) {
    await setFlash({ form: 'still', errors: [{ field: 'still', href: 'still', text: t('still.error') }], values: {} })
    redirect('/status/still-needed')
  }
  await clearFlash()
  after(sendMessage(ref, kind, '', null), kind)
}

export async function changedAction(form: FormData) {
  const ref = await signedIn()
  const { t } = words()
  const change = text(form, 'change').trim()
  const phone = text(form, 'phoneBack')
  const errors: FieldError[] = []
  if (!change) errors.push({ field: 'change', href: 'change', text: t('changed.error.empty') })
  else if (change.length > MAX_MESSAGE) errors.push({ field: 'change', href: 'change', text: t('changed.error.long', { max: MAX_MESSAGE }) })
  if (phone !== 'yes' && phone !== 'no') errors.push({ field: 'phoneBack', href: 'phoneBack', text: t('changed.error.phone') })
  if (errors.length) {
    await setFlash({ form: 'changed', errors, values: { change: clip(change), phoneBack: phone === 'yes' || phone === 'no' ? phone : '' } })
    redirect('/status/changed')
  }
  await clearFlash()
  after(sendMessage(ref, 'changed', change, phone === 'yes'), 'changed')
}

export async function notNeededAction(form: FormData) {
  const ref = await signedIn()
  const { t } = words()
  const reason = text(form, 'reason').trim()
  if (reason.length > MAX_MESSAGE) {
    await setFlash({ form: 'not-needed', errors: [{ field: 'reason', href: 'reason', text: t('notNeeded.error.long', { max: MAX_MESSAGE }) }], values: { reason: clip(reason) } })
    redirect('/status/no-longer-needed')
  }
  await clearFlash()
  after(sendMessage(ref, 'not-needed', reason, null), 'not-needed')
}
