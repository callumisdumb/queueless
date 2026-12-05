/**
 * Every change that can be made to a request. Each function edits a copy of the record that the
 * store hands it, writes the history line, and queues any text for the person.
 * Plain logic again: no database, no framework.
 */
import { POLICIES } from '@/content/policies'
import { fmtDate, fmtHours, fmtTime, lowerFirst, okDate } from './format'
import { ACCESS_KEYS, BANDS, BY_KEYS, CHANGE_TYPES, HARD_KEYS, SERVICES, STAGES, TIME_KEYS, WORKERS, assessed, checkinOpen, isBand, notFunded, openChange, outItems, stageIndex } from './rules'
import type { AccessKey, Band, ByKey, Case, ChangeType, HardKey, PolicyKey, StageId, TimeKey } from './types'
import type { T } from './wording'

export interface Ctx {
  t: T
  /** The moment the action happened, in milliseconds. */
  now: number
  /** The address a person follows to reach their tracker. */
  link: (ref: string) => string
  policy: PolicyKey
  /** The name of the case system, for history lines. */
  system: string
}

export type Result<Extra = object> = ({ ok: true } & Extra) | { ok: false; error: string }

const iso = (ctx: Ctx) => new Date(ctx.now).toISOString()
const clip = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)

export function addLog(c: Case, at: string, who: string, text: string, pub: boolean, ptext?: string) {
  c.log.unshift(ptext ? { at, who, text, pub, ptext } : { at, who, text, pub })
  if (c.log.length > 60) c.log.length = 60
}

/** Texts are pretend in this version: they are kept on the record and shown on the person's page. */
export function addText(c: Case, at: string, body: string) {
  c.texts.push({ at, body })
  if (c.texts.length > 30) c.texts.splice(0, c.texts.length - 30)
}

const team = (ctx: Ctx) => ({ phone: ctx.t('team.phone'), team: ctx.t('team.name') })

/**
 * A form can arrive twice: a double click, a slow connection, the back button. These spot the second copy
 * so that it counts once. Nobody should get two texts, or have a request moved two steps, by accident.
 */
const MOMENTS = 10_000
const moments = (at: string | undefined, ctx: Ctx, within = MOMENTS) => !!at && ctx.now - new Date(at).getTime() < within
const saidTwice = (c: Case, line: string, ctx: Ctx) => c.log[0]?.text === line && moments(c.log[0].at, ctx)

/* ---------- things the person does ---------- */

export function answerStill(c: Case, ctx: Ctx): Result {
  /* The same answer sent again is still a yes. Anything else means there was no check-in to answer. */
  if (!checkinOpen(c)) return !c.closed && c.checkin?.reply === 'still' ? { ok: true } : { ok: false, error: 'none' }
  const at = iso(ctx)
  c.checkin = { ...c.checkin!, reply: 'still', repliedAt: at }
  addLog(c, at, ctx.t('change.by.person'), 'Answered the check-in: still needs the assessment', true, ctx.t('update.stillNeed'))
  return { ok: true }
}

export function askToStop(c: Case, ctx: Ctx): Result {
  if (c.closed || c.stage === 'started') return { ok: false, error: 'closed' }
  if (c.stop?.status === 'new') return { ok: true }
  const at = iso(ctx)
  c.stop = { at, status: 'new' }
  if (checkinOpen(c)) c.checkin = { ...c.checkin!, reply: 'stop', repliedAt: at }
  addLog(c, at, ctx.t('change.by.person'), 'Said they may not need this now', true, ctx.t('update.stopAsked'))
  return { ok: true }
}

export interface ChangeInput {
  types: string[]
  text: string
  by: string
}

export function reportChange(c: Case, input: ChangeInput, ctx: Ctx): Result {
  const types = CHANGE_TYPES.filter((k) => input.types.includes(k)) as ChangeType[]
  const text = clip(input.text, 600)
  const by: ByKey = BY_KEYS.includes(input.by as ByKey) ? (input.by as ByKey) : 'person'
  if (!types.length && !text) return { ok: false, error: 'empty' }
  const last = c.changes[c.changes.length - 1]
  if (last && last.status === 'new' && last.text === text && last.types.join() === types.join() && moments(last.at, ctx)) return { ok: true }
  const at = iso(ctx)
  c.changes.push({ id: `ch${ctx.now.toString(36)}`, at, by, types, text, status: 'new', reviewedAt: '', outcome: '' })
  if (c.changes.length > 12) c.changes.splice(0, c.changes.length - 12)
  if (checkinOpen(c)) c.checkin = { ...c.checkin!, reply: 'changed', repliedAt: at }
  const labels = types.map((k) => ctx.t(`change.type.${k}`))
  addLog(c, at, ctx.t(`change.by.${by}`), `Reported a change${labels.length ? `: ${labels.join('; ')}` : ''}`, true, ctx.t('update.changeSent'))
  addText(c, at, ctx.t('sms.changeThanks', team(ctx)))
  return { ok: true }
}

export interface PrepInput {
  matters: string
  hard: string[]
  who: string
  access: string
  times: string[]
  short: boolean
  comms: string
}

export function savePrep(c: Case, input: PrepInput, ctx: Ctx): Result {
  if (c.closed || assessed(c)) return { ok: false, error: 'closed' }
  const matters = clip(input.matters, 400)
  const hard = HARD_KEYS.filter((k) => input.hard.includes(k)) as HardKey[]
  const who = clip(input.who, 120)
  const access: AccessKey = (ACCESS_KEYS as string[]).includes(input.access) ? (input.access as AccessKey) : ''
  const times = TIME_KEYS.filter((k) => input.times.includes(k)) as TimeKey[]
  const comms = clip(input.comms, 200)
  const short = !!input.short
  if (!matters && !hard.length && !who && !access && !times.length && !short && !comms) return { ok: false, error: 'empty' }
  const had = !!c.prep
  const at = iso(ctx)
  c.prep = { at, matters, hard, who, access, times, short, comms }
  addLog(c, at, ctx.t('change.by.person'), `${had ? 'Changed' : 'Sent'} get-ready answers`, true, ctx.t(had ? 'update.prepChanged' : 'update.prepSent'))
  return { ok: true }
}

/* ---------- things staff do ---------- */

export function sendCheckin(c: Case, how: string, ctx: Ctx): Result {
  if (c.closed) return { ok: false, error: 'closed' }
  /* One sent a moment ago is the one that was asked for. A second text would only confuse. */
  if (checkinOpen(c) && moments(c.checkin?.sentAt, ctx, 60_000)) return { ok: true }
  const at = iso(ctx)
  const old = c.checkin
  if (old && (old.reply === 'still' || old.reply === 'phoned')) {
    c.ciPast = [...c.ciPast, { reply: old.reply, at: old.repliedAt || old.sentAt }].slice(-6)
  }
  c.checkin = { sentAt: at, reply: '', repliedAt: '' }
  addLog(c, at, 'Staff', how, false)
  addText(c, at, ctx.t('sms.checkin', { link: ctx.link(c.ref) }))
  return { ok: true }
}

export function setBand(c: Case, to: unknown, why: unknown, ctx: Ctx): Result {
  if (c.closed) return { ok: false, error: 'closed' }
  if (!isBand(to) || to === c.band) return { ok: false, error: 'same' }
  const reason = clip(why, 200)
  if (!reason) return { ok: false, error: 'why' }
  const from = c.band
  c.band = to
  addLog(c, iso(ctx), 'Staff', `Priority changed from ${BANDS[from].label} to ${BANDS[to].label}. ${reason}`, false)
  return { ok: true }
}

export interface AdvanceInput {
  /** The stage the worker was looking at when they pressed the button. If the request has moved since, nothing happens. */
  from?: string
  assessor?: string
  /** The visit time as an ISO timestamp. */
  when?: string | null
  risk?: string
  service?: string
  hours?: string | number
  advice?: string
}

/** Moves a request to its next step. Recording the assessment outcome applies the chosen partnership's funding rule. */
export function advance(c: Case, input: AdvanceInput, ctx: Ctx): Result<{ moved: StageId; eligible: boolean }> {
  if (c.closed) return { ok: false, error: 'closed' }
  if (input.from !== undefined && input.from !== c.stage) return { ok: false, error: 'moved' }
  const next = STAGES[stageIndex(c.stage) + 1]
  if (!next) return { ok: false, error: 'done' }
  const at = iso(ctx)
  const pol = POLICIES[ctx.policy]
  const link = ctx.link(c.ref)
  let eligible = true

  if (next.id === 'assigned' || next.id === 'booked') {
    c.assessor = WORKERS.includes(String(input.assessor)) ? String(input.assessor) : c.assessor || WORKERS[0]
  }
  if (next.id === 'checked') {
    addLog(c, at, 'Staff', 'Request checked by the duty team', true, ctx.t('update.checked'))
    addText(c, at, ctx.t('sms.checked', { link }))
  } else if (next.id === 'assigned') {
    addLog(c, at, 'Staff', `${c.assessor} assigned as assessor`, true, ctx.t('update.assigned', { assessor: c.assessor }))
    addText(c, at, ctx.t('sms.assigned', { assessor: c.assessor }))
  } else if (next.id === 'booked') {
    if (!okDate(input.when)) return { ok: false, error: 'when' }
    c.appointment = input.when
    const when = `${fmtDate(c.appointment)} at ${fmtTime(c.appointment)}`
    addLog(c, at, 'Staff', `Assessment booked for ${when} with ${c.assessor}`, true, ctx.t('update.booked', { when, assessor: c.assessor }))
    addText(c, at, ctx.t('sms.booked', { when, assessor: c.assessor, link }))
  } else if (next.id === 'arranging') {
    const risk: Band = isBand(input.risk) ? input.risk : c.band
    const word = BANDS[risk].label.toLowerCase()
    eligible = pol.funded.includes(risk)
    if (eligible) {
      const service = SERVICES.includes(String(input.service)) ? String(input.service) : SERVICES[0]
      const hours = service === 'Care at home' ? Math.min(168, Math.max(0, Math.round((Number.parseFloat(String(input.hours ?? '')) || 0) * 2) / 2)) : 0
      if (service === 'Care at home' && !hours) return { ok: false, error: 'hours' }
      c.service = service
      c.hours = hours
      c.advice = ''
      const what = lowerFirst(service)
      addLog(
        c,
        at,
        'Staff',
        `Assessment done, assessed as ${word} risk. Eligible under ${pol.name} rules. Arranging ${what}${hours ? `, ${fmtHours(hours)} hours a week` : ''}`,
        true,
        hours ? ctx.t('update.outcomeFundedHours', { service: what, hours: fmtHours(hours) }) : ctx.t('update.outcomeFunded', { service: what }),
      )
      addText(c, at, ctx.t('sms.outcomeFunded', { service: what }))
    } else {
      c.service = ''
      c.hours = 0
      c.advice = clip(input.advice, 400)
      c.closed = { at, reason: `Assessed as ${word} risk. Advice and other support given.` }
      addLog(
        c,
        at,
        'Staff',
        `Assessment done, assessed as ${word} risk. Below the funding threshold under ${pol.name} rules (${pol.fundedText}). Advice and other support given`,
        true,
        ctx.t('update.outcomeNotFunded'),
      )
      addText(c, at, ctx.t('sms.outcomeNotFunded', { link }))
    }
    c.outcome = { risk, eligible, policy: ctx.policy, funded: pol.fundedText, note: !eligible && risk === 'moderate' ? pol.moderateNote : '', at }
  } else if (next.id === 'started') {
    const service = c.service || 'Support'
    addLog(c, at, 'Staff', `${service} started`, true, ctx.t('update.started', { service }))
    addText(c, at, ctx.t('sms.started', { service: lowerFirst(c.service || 'support'), ...team(ctx) }))
  }
  c.stage = next.id
  c.stageAt = { ...c.stageAt, [next.id]: at }
  return { ok: true, moved: next.id, eligible }
}

/** Undoes a step moved by mistake, and tells the person, so nobody is left reading a wrong update. */
export function stepBack(c: Case, ctx: Ctx, from?: string): Result<{ to: StageId }> {
  if (c.closed) return { ok: false, error: 'closed' }
  if (from !== undefined && from !== c.stage) return { ok: false, error: 'moved' }
  const idx = stageIndex(c.stage)
  if (idx < 1) return { ok: false, error: 'first' }
  const prev = STAGES[idx - 1]
  const was = STAGES[idx]
  const at = iso(ctx)
  const stageAt = { ...c.stageAt }
  delete stageAt[was.id]
  c.stageAt = stageAt
  c.stage = prev.id
  if (was.id === 'arranging') c.outcome = null
  const step = ctx.t(`stage.${prev.id}`)
  addLog(c, at, 'Staff', `Stage moved back to ${prev.staff} to correct a mistake`, true, ctx.t('update.correction', { step }))
  addText(c, at, ctx.t('sms.correction', { step }))
  return { ok: true, to: prev.id }
}

/** `id` is the report the worker was reading. If a different one is waiting now, nothing is marked as read. */
export function saveReview(c: Case, input: { id?: string; band?: string; reply?: string }, ctx: Ctx): Result {
  const ch = openChange(c)
  if (!ch) return { ok: false, error: 'none' }
  if (input.id !== undefined && input.id !== ch.id) return { ok: false, error: 'stale' }
  const at = iso(ctx)
  const from = c.band
  const to: Band = !c.closed && isBand(input.band) ? input.band : from
  const reply = clip(input.reply, 400)
  ch.status = 'reviewed'
  ch.reviewedAt = at
  ch.outcome = to !== from ? `Priority ${BANDS[from].label} to ${BANDS[to].label}` : 'Priority unchanged'
  if (to !== from) {
    c.band = to
    addLog(c, at, 'Staff', `Priority changed from ${BANDS[from].label} to ${BANDS[to].label} after a reported change`, false)
  }
  if (reply) {
    addLog(c, at, 'Staff', `Reply to the reported change: ${reply}`, true, ctx.t('update.reply', { text: reply }))
    addText(c, at, ctx.t('sms.message', { text: reply }))
  } else {
    addLog(c, at, 'Staff', 'Reported change read by a worker', true, ctx.t('update.changeRead'))
  }
  return { ok: true }
}

/** A request only closes after a worker has spoken to the person. */
export function closeAfterCall(c: Case, ctx: Ctx): Result {
  if (c.closed || c.stop?.status !== 'new') return { ok: false, error: 'none' }
  const at = iso(ctx)
  c.stop = { ...c.stop, status: 'closed', doneAt: at }
  c.closed = { at, reason: 'No longer needed, confirmed by phone.' }
  addLog(c, at, 'Staff', 'Request closed after a phone call', true, ctx.t('update.closedByPhone'))
  addText(c, at, ctx.t('sms.closed', team(ctx)))
  return { ok: true }
}

export function keepAfterCall(c: Case, ctx: Ctx): Result {
  if (c.closed || c.stop?.status !== 'new') return { ok: false, error: 'none' }
  const at = iso(ctx)
  c.stop = { ...c.stop, status: 'kept', doneAt: at }
  addLog(c, at, 'Staff', 'Phoned: still needs the assessment, request kept open', true, ctx.t('update.keptOpen'))
  return { ok: true }
}

/** Silence never closes a request. A worker phones, and this records that they did. */
export function logCall(c: Case, ctx: Ctx): Result {
  if (!checkinOpen(c)) return { ok: false, error: 'none' }
  const at = iso(ctx)
  c.checkin = { ...c.checkin!, reply: 'phoned', repliedAt: at }
  addLog(c, at, 'Staff', 'Phoned after no reply to the check-in. Still needs the assessment', false)
  return { ok: true }
}

export function postMessage(c: Case, text: unknown, ctx: Ctx): Result {
  const body = clip(text, 400)
  if (!body) return { ok: false, error: 'empty' }
  if (saidTwice(c, `Update posted: ${body}`, ctx)) return { ok: true }
  const at = iso(ctx)
  addLog(c, at, 'Staff', `Update posted: ${body}`, true, ctx.t('update.message', { text: body }))
  addText(c, at, ctx.t('sms.message', { text: body }))
  return { ok: true }
}

export function addNote(c: Case, text: unknown, ctx: Ctx): Result {
  const body = clip(text, 300)
  if (!body) return { ok: false, error: 'empty' }
  if (saidTwice(c, `Note: ${body}`, ctx)) return { ok: true }
  addLog(c, iso(ctx), 'Staff', `Note: ${body}`, false)
  return { ok: true }
}

export function reopen(c: Case, ctx: Ctx): Result {
  if (!c.closed) return { ok: false, error: 'open' }
  const at = iso(ctx)
  const fresh = notFunded(c)
  c.closed = null
  if (c.stop) c.stop = { ...c.stop, status: 'kept' }
  if (fresh) {
    c.outcome = null
    c.advice = ''
    c.stage = 'checked'
    c.assessor = ''
    c.appointment = ''
    c.service = ''
    c.hours = 0
    c.receivedAt = at
    c.stageAt = { received: at, checked: at }
    addLog(c, at, 'Staff', 'Reopened for a new assessment', true, ctx.t('update.reopenedNew'))
  } else {
    addLog(c, at, 'Staff', 'Request reopened', true, ctx.t('update.reopened'))
  }
  return { ok: true }
}

/* ---------- the link to the case system ---------- */

export function markRecorded(c: Case, id: string, ctx: Ctx): Result {
  const item = outItems(c, ctx.t).find((i) => i.id === id)
  if (!item || item.done) return { ok: false, error: 'none' }
  const at = iso(ctx)
  const recorded = { ...c.recorded, [id]: { at } }
  const keys = Object.keys(recorded)
  for (const k of keys.slice(0, Math.max(0, keys.length - 40))) delete recorded[k]
  c.recorded = recorded
  addLog(c, at, 'Staff', `Marked as recorded in ${ctx.system}: ${item.kind.toLowerCase()}`, false)
  return { ok: true }
}

export function unmarkRecorded(c: Case, id: string, ctx: Ctx): Result {
  const item = outItems(c, ctx.t).find((i) => i.id === id)
  if (!item || !item.done) return { ok: false, error: 'none' }
  const recorded = { ...c.recorded }
  delete recorded[id]
  c.recorded = recorded
  addLog(c, iso(ctx), 'Staff', `Recorded mark removed: ${item.kind.toLowerCase()}`, false)
  return { ok: true }
}
