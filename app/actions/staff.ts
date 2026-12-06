'use server'

/**
 * Forms on the staff pages. Each one checks the sign-in itself: a page that is hidden is not a page that is locked.
 */
import { redirect } from 'next/navigation'
import { caller, isStaff, lockOn, passcodeMatches, safeNext, startStaffSession } from '@/lib/auth'
import { syncAll } from '@/lib/connector'
import { clearFlash, setFlash } from '@/lib/flash'
import { brakes } from '@/lib/limits'
import { said } from '@/lib/page'
import { readOverrides, writeOverrides } from '@/lib/service'
import { sector } from '@/lib/sector'
import { GROUPS, baseWording, checkWording, isWordKey } from '@/lib/wording'

const text = (form: FormData, name: string) => String(form.get(name) ?? '')

async function staffOnly() {
  if (!(await isStaff())) redirect('/staff/sign-in')
}

export async function staffSignInAction(form: FormData) {
  const next = safeNext(text(form, 'next'))
  if (!lockOn()) redirect(next)
  const who = await caller()
  const b = brakes()
  const back = `/staff/sign-in?next=${encodeURIComponent(next)}`
  if (b.staffCaller.blocked(who) || b.staffEveryone.blocked('all')) {
    await setFlash({ form: 'staff-sign-in', errors: [{ field: 'passcode', href: 'passcode', text: 'You have entered the wrong passcode too many times. Try again in 10 minutes.' }], values: {} })
    redirect(back)
  }
  const passcode = text(form, 'passcode')
  if (!passcode) {
    await setFlash({ form: 'staff-sign-in', errors: [{ field: 'passcode', href: 'passcode', text: 'Enter the passcode' }], values: {} })
    redirect(back)
  }
  if (!passcodeMatches(passcode)) {
    b.staffCaller.fail(who)
    b.staffEveryone.fail('all')
    await setFlash({ form: 'staff-sign-in', errors: [{ field: 'passcode', href: 'passcode', text: 'Enter the correct passcode' }], values: {} })
    redirect(back)
  }
  b.staffCaller.clear(who)
  await clearFlash()
  await startStaffSession()
  redirect(next)
}

/** Where the Wording page returns to: the same group or search, at the line that was changed. */
function wordingUrl(form: FormData, key: string, done = ''): string {
  const p = new URLSearchParams()
  const q = text(form, 'q').trim().slice(0, 60)
  const g = text(form, 'g')
  if (q) p.set('q', q)
  else if (GROUPS.some((group) => group.id === g)) p.set('g', g)
  const query = [p.toString(), done ? said(done, 'done') : ''].filter(Boolean).join('&')
  return `/staff/wording${query ? `?${query}` : ''}${key ? `#w-${key}` : ''}`
}

export async function saveWordingAction(form: FormData) {
  await staffOnly()
  const key = text(form, 'key')
  if (!isWordKey(key)) redirect('/staff/wording')
  const value = text(form, 'value').replace(/\r\n/g, '\n')
  const problem = checkWording(key, value)
  if (problem) {
    await setFlash({ form: 'wording', errors: [{ field: key, href: `f-${key}`, text: problem }], values: { key, draft: value.slice(0, 1200) } })
    redirect(wordingUrl(form, key))
  }
  await clearFlash()
  const overrides = readOverrides()
  const trimmed = value.trim()
  if (trimmed === baseWording(sector())[key]) delete overrides[key]
  else overrides[key] = trimmed
  writeOverrides(overrides)
  redirect(wordingUrl(form, key, 'saved'))
}

export async function restoreWordingAction(form: FormData) {
  await staffOnly()
  const key = text(form, 'key')
  if (!isWordKey(key)) redirect('/staff/wording')
  const overrides = readOverrides()
  delete overrides[key]
  writeOverrides(overrides)
  await clearFlash()
  redirect(wordingUrl(form, key, 'restored'))
}

export async function restoreAllWordingAction() {
  await staffOnly()
  writeOverrides({})
  redirect(`/staff/wording?${said('restored-all', 'done')}`)
}

export async function syncNowAction() {
  await staffOnly()
  syncAll()
  redirect(`/staff/connection?${said('synced', 'done')}`)
}
