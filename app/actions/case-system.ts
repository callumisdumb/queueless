'use server'

/**
 * Forms in the demo case system. They only work in demo mode and only for signed-in staff.
 */
import { notFound, redirect } from 'next/navigation'
import { isStaff } from '@/lib/auth'
import {
  addReferral,
  askCheckin,
  assignWorker,
  bookVisit,
  closeRequest,
  markAssessed,
  markChecked,
  markRead,
  recordReply,
  reopenRequest,
  resetDemo,
  stepBack,
} from '@/lib/case-system/actions'
import type { Reply } from '@/lib/case-system/types'
import { ukLocalToIso } from '@/lib/dates'
import { clearFlash, setFlash } from '@/lib/flash'
import { said } from '@/lib/page'
import { demoMode } from '@/lib/service'
import { isCloseReason, isVisitKind } from '@/lib/types'

const text = (form: FormData, name: string) => String(form.get(name) ?? '')

async function allowed() {
  if (!demoMode()) notFound()
  if (!(await isStaff())) redirect('/staff/sign-in?next=/case-system')
}

const idOf = (form: FormData) => {
  const id = text(form, 'id')
  return /^SM\d{4,9}$/.test(id) ? id : ''
}

function back(id: string, changed: boolean, code: string): never {
  redirect(changed ? `/case-system/${id}?${said(code, 'done')}` : `/case-system/${id}`)
}

export async function csCheckAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  back(id, markChecked(id), 'checked')
}

export async function csAssignAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  back(id, assignWorker(id, text(form, 'worker')), 'assigned')
}

export async function csBookAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  const at = ukLocalToIso(text(form, 'when'))
  const kind = text(form, 'kind')
  const errors = [
    ...(at && Date.parse(at) > Date.now() ? [] : [{ field: 'when', href: 'when', text: 'Enter a date and time in the future' }]),
    ...(isVisitKind(kind) ? [] : [{ field: 'kind', href: 'kind', text: 'Select how the assessment will happen' }]),
  ]
  if (errors.length || !at || !isVisitKind(kind)) {
    await setFlash({ form: 'cs-book', errors, values: { when: text(form, 'when').slice(0, 20), kind: isVisitKind(kind) ? kind : '' } })
    redirect(`/case-system/${id}#book`)
  }
  await clearFlash()
  back(id, bookVisit(id, at, kind), 'booked')
}

export async function csAssessedAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  back(id, markAssessed(id), 'assessed')
}

export async function csAskAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  back(id, askCheckin(id), 'asked')
}

export async function csReplyAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  const reply = text(form, 'reply')
  back(id, ['yes', 'no', 'unsure'].includes(reply) && recordReply(id, reply as Reply), 'replied')
}

export async function csCloseAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  const reason = text(form, 'reason')
  back(id, isCloseReason(reason) && closeRequest(id, reason), 'closed')
}

export async function csReopenAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  back(id, reopenRequest(id), 'reopened')
}

export async function csBackAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  back(id, stepBack(id), 'moved-back')
}

export async function csReadAction(form: FormData) {
  await allowed()
  const id = idOf(form)
  markRead(id, text(form, 'message').slice(0, 80))
  redirect(`/case-system/${id}#messages`)
}

export async function csAddAction() {
  await allowed()
  const person = addReferral()
  redirect(`/case-system/${person.id}?${said('added', 'done')}`)
}

export async function csResetAction() {
  await allowed()
  resetDemo()
  redirect(`/case-system?${said('reset', 'done')}`)
}
