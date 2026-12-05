/**
 * What a request means: who is waiting, who needs a look, what is owed to the case system.
 * Everything here is plain logic with no database or framework in it, so it is easy to test
 * and would move to another framework unchanged.
 */
import { DAY, daysBetween, okDate } from './format'
import type { AccessKey, Band, ByKey, Case, ChangeType, HardKey, OutItem, Prep, StageId, TimeKey } from './types'
import type { T } from './wording'

export const STAGES: { id: StageId; staff: string }[] = [
  { id: 'received', staff: 'Received' },
  { id: 'checked', staff: 'On the list' },
  { id: 'assigned', staff: 'Assessor assigned' },
  { id: 'booked', staff: 'Assessment booked' },
  { id: 'arranging', staff: 'Arranging support' },
  { id: 'started', staff: 'Support started' },
]

/** Example targets for how soon someone is assessed. Each partnership sets its own. */
export const BANDS: Record<Band, { label: string; days: number }> = {
  critical: { label: 'Critical', days: 2 },
  substantial: { label: 'Substantial', days: 14 },
  moderate: { label: 'Moderate', days: 42 },
  low: { label: 'Low', days: 84 },
}
export const BAND_ORDER: Band[] = ['critical', 'substantial', 'moderate', 'low']
export const CHANGE_TYPES: ChangeType[] = ['fall', 'health', 'carer', 'coping', 'appointment', 'contact', 'better', 'other']
export const BY_KEYS: ByKey[] = ['person', 'relative', 'other']
export const HARD_KEYS: HardKey[] = ['wash', 'meals', 'meds', 'move', 'out', 'house', 'alone', 'caring']
export const ACCESS_KEYS: Exclude<AccessKey, ''>[] = ['door', 'someone', 'keysafe', 'phone']
export const TIME_KEYS: TimeKey[] = ['am', 'pm']
export const WORKERS = ['Kirsty Balfour', 'Rashid Anwar', 'Morag Dewar', 'Stuart Imrie']
export const SERVICES = ['Care at home', 'Care home place', 'Equipment or adaptations', 'Short break for a carer', 'Day support']
export const FLOW: [StageId, string][] = [
  ['received', 'Waiting to be checked'],
  ['checked', 'Waiting for an assessor'],
  ['assigned', 'Waiting for a visit date'],
  ['booked', 'Visit booked'],
  ['arranging', 'Assessed, waiting for support'],
]
/** A check-in is due once someone has waited this many days without one. */
export const CHECK_AFTER = 28
/** No reply after this many days means a phone call. */
export const SILENT_AFTER = 7
export const FLAG_TEXT = { change: 'Change reported', stop: 'May not need this', silent: 'No reply to check-in' } as const
export type Flag = keyof typeof FLAG_TEXT

export const REF_PATTERN = /^QL-[A-Z0-9]{4}$/
export const isBand = (v: unknown): v is Band => typeof v === 'string' && v in BANDS
export const isStage = (v: unknown): v is StageId => STAGES.some((s) => s.id === v)
export const stageIndex = (id: StageId) => STAGES.findIndex((s) => s.id === id)
export const stageOf = (c: Case) => STAGES[Math.max(0, stageIndex(c.stage))]

/** Tidies what someone typed into a reference: any case, spaces allowed, the QL- part optional. */
/**
 * Tidies a reference the way a person might type it from a text message:
 * any case, with or without the "QL", with a space or any kind of dash.
 * Returns '' for anything that cannot be a reference.
 */
export function cleanRef(input: unknown): string {
  if (typeof input !== 'string' || input.length > 40) return ''
  const v = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  const code = v.length === 6 && v.startsWith('QL') ? v.slice(2) : v
  const ref = `QL-${code}`
  return REF_PATTERN.test(ref) ? ref : ''
}

export const assessed = (c: Case) => stageIndex(c.stage) >= 4
export const finished = (c: Case) => !!c.closed || c.stage === 'started'
export const notFunded = (c: Case) => !!c.outcome && c.outcome.eligible === false
export const waitEnd = (c: Case) => (c.closed ? c.closed.at : c.stage === 'started' && c.stageAt.started ? c.stageAt.started : null)
export const waitingDays = (c: Case, now: number) => daysBetween(c.receivedAt, waitEnd(c) ?? now)
export const targetDate = (c: Case) => new Date(new Date(c.receivedAt).getTime() + BANDS[c.band].days * DAY).toISOString()
export const overTarget = (c: Case, now: number) => !c.closed && !assessed(c) && daysBetween(c.receivedAt, now) > BANDS[c.band].days
export const openChange = (c: Case) => c.changes.find((x) => x.status === 'new')
export const checkinOpen = (c: Case) => !c.closed && !!c.checkin && !!c.checkin.sentAt && !c.checkin.reply
export const checkinSilent = (c: Case, now: number) => checkinOpen(c) && daysBetween(c.checkin!.sentAt, now) >= SILENT_AFTER

/** Why a worker should look at this request today. A reported change counts even on a closed request. */
export function flags(c: Case, now: number): Flag[] {
  const f: Flag[] = []
  if (openChange(c)) f.push('change')
  if (c.closed) return f
  if (c.stop?.status === 'new') f.push('stop')
  if (checkinSilent(c, now)) f.push('silent')
  return f
}

/** Waiting a long time, not yet booked, nothing already open with them, and no recent check-in. */
export function needsCheckin(c: Case, now: number): boolean {
  if (c.closed || stageIndex(c.stage) >= 3) return false
  if (waitingDays(c, now) < CHECK_AFTER) return false
  if (openChange(c) || c.stop?.status === 'new') return false
  const ci = c.checkin
  if (!ci || !ci.sentAt) return true
  return !!ci.reply && daysBetween(ci.repliedAt || ci.sentAt, now) >= CHECK_AFTER
}

/** Still waiting for a visit and has said a short-notice visit is fine. */
export const shortOk = (c: Case) => !c.closed && stageIndex(c.stage) < 3 && !!c.prep?.short

/** A stand-in for the person's ID in the case system, so the demo can show matching on an ID. */
export function sysId(c: Pick<Case, 'ref'>): string {
  let h = 0
  for (const ch of c.ref) h = (h * 31 + ch.charCodeAt(0)) % 900_000
  return String(100_000 + h)
}

const stamp36 = (v: string) => (okDate(v) ? new Date(v).getTime().toString(36) : '0')
const tidy = (v: string) => String(v ?? '').replace(/[.\s]+$/, '')

/** The get-ready answers as label and value pairs, for the worker and for the case system. */
export function prepLines(p: Prep | null, t: T): [label: string, value: string][] {
  const rows: [string, string][] = []
  if (!p) return rows
  if (p.matters) rows.push(['Matters most', tidy(p.matters)])
  const hard = p.hard.filter((k) => HARD_KEYS.includes(k)).map((k) => t(`prep.hard.${k}`))
  if (hard.length) rows.push(['Hardest', hard.join(', ')])
  if (p.who) rows.push(['Who should be there', tidy(p.who)])
  if (p.access) rows.push(['Getting in', tidy(t(`prep.access.${p.access}`))])
  const times = p.times.filter((k) => TIME_KEYS.includes(k)).map((k) => t(`prep.time.${k}`))
  if (times.length || p.short) rows.push(['When', `${times.length ? times.join(' or ') : 'Any time'}${p.short ? '. Can take a visit at short notice' : ''}`])
  if (p.comms) rows.push(['Helps us talk', tidy(p.comms)])
  return rows
}

/**
 * What this person has told Queueless that still has to reach the case system.
 * Worked out from the record each time, so nothing can be left off the list by mistake.
 */
export function outItems(c: Case, t: T): OutItem[] {
  const items: OutItem[] = []
  const add = (id: string, at: string, kind: string, text: string) => {
    if (!okDate(at)) return
    const mark = c.recorded[id]
    items.push({ id, at, kind, text, done: !!mark, doneAt: mark?.at ?? '' })
  }
  for (const ch of c.changes) {
    if (!ch?.id) continue
    const bits: string[] = []
    const labels = ch.types.filter((k) => CHANGE_TYPES.includes(k)).map((k) => t(`change.type.${k}`))
    if (labels.length) bits.push(`${labels.join('; ')}.`)
    if (ch.text) bits.push(`"${ch.text.trim()}"`)
    add(`chg-${ch.id}`, ch.at, 'Change reported', `${t(`change.by.${ch.by}`)} said: ${bits.join(' ')}`)
  }
  const answers = [...c.ciPast]
  if (c.checkin?.reply) answers.push({ reply: c.checkin.reply, at: c.checkin.repliedAt || c.checkin.sentAt })
  for (const a of answers) {
    if (a.reply === 'still') add(`ci-${stamp36(a.at)}`, a.at, 'Check-in answer', 'Answered the check-in: still needs the assessment.')
    if (a.reply === 'phoned') add(`ci-${stamp36(a.at)}`, a.at, 'Phone call', 'No reply to the check-in, so a worker phoned. Still needs the assessment.')
  }
  if (c.stop?.at) {
    add(`stop-${stamp36(c.stop.at)}`, c.stop.at, 'Asked to cancel', `Said they may not need this now.${c.stop.status === 'new' ? ' A worker phones before anything closes.' : ''}`)
    if (c.stop.status === 'kept' && c.stop.doneAt) add(`keep-${stamp36(c.stop.doneAt)}`, c.stop.doneAt, 'Phone call', 'Phoned about cancelling. Still needs the assessment, so the request stays open.')
    if (c.stop.status === 'closed' && c.closed) add(`shut-${stamp36(c.closed.at)}`, c.closed.at, 'Closed', 'Closed after a phone call. No longer needed.')
  }
  if (c.prep?.at) {
    const rows = prepLines(c.prep, t)
    if (rows.length) add(`prep-${stamp36(c.prep.at)}`, c.prep.at, 'Get-ready answers', `${rows.map((r) => `${r[0]}: ${r[1]}`).join('. ')}.`)
  }
  return items.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
}

export interface FlowRow {
  id: StageId
  label: string
  people: number
  typical: number
  longest: number
  total: number
}

/** How many people sit at each step and how long they have been there. Typical is the middle value. */
export function flowRows(cases: Case[], now: number): FlowRow[] {
  const open = cases.filter((c) => !finished(c))
  return FLOW.map(([id, label]) => {
    const days = open
      .filter((c) => c.stage === id)
      .map((c) => daysBetween(c.stageAt[id] || c.receivedAt, now))
      .sort((a, b) => a - b)
    const n = days.length
    const mid = Math.floor(n / 2)
    const typical = !n ? 0 : n % 2 ? days[mid] : Math.round((days[mid - 1] + days[mid]) / 2)
    return { id, label, people: n, typical, longest: n ? days[n - 1] : 0, total: days.reduce((a, b) => a + b, 0) }
  })
}

/** Queue order: anything needing a look first, then open before finished, then by priority, then longest wait. */
export function queueOrder(now: number) {
  return (a: Case, b: Case) => {
    const fa = flags(a, now).length ? 0 : 1
    const fb = flags(b, now).length ? 0 : 1
    if (fa !== fb) return fa - fb
    const da = finished(a) ? 1 : 0
    const db = finished(b) ? 1 : 0
    if (da !== db) return da - db
    const ba = BAND_ORDER.indexOf(a.band)
    const bb = BAND_ORDER.indexOf(b.band)
    if (ba !== bb) return ba - bb
    return waitingDays(b, now) - waitingDays(a, now)
  }
}

export type QueueFilter = 'all' | 'look' | 'todo' | 'support' | 'short' | 'done'
export const QUEUE_FILTERS: [QueueFilter, string][] = [
  ['all', 'Everyone'],
  ['look', 'Needs a look'],
  ['todo', 'Not yet assessed'],
  ['support', 'Waiting for support'],
  ['short', 'Short notice'],
  ['done', 'Started or closed'],
]
export const isQueueFilter = (v: unknown): v is QueueFilter => QUEUE_FILTERS.some((f) => f[0] === v)

export function filterQueue(cases: Case[], filter: QueueFilter, search: string, now: number): Case[] {
  const q = search.trim().toLowerCase()
  return cases
    .filter((c) => {
      if (q && !`${c.name} ${c.ref} ${c.area}`.toLowerCase().includes(q)) return false
      const done = finished(c)
      if (filter === 'look') return flags(c, now).length > 0
      if (filter === 'todo') return !done && !assessed(c)
      if (filter === 'support') return !done && c.stage === 'arranging'
      if (filter === 'done') return done
      if (filter === 'short') return shortOk(c)
      return true
    })
    .sort(queueOrder(now))
}

/** Fills in anything missing, so an old or partial record can never break a page. */
export function normalise(raw: unknown, ref?: string): Case | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const c: Case = {
    ref: String(ref || o.ref || ''),
    name: String(o.name || 'Unknown'),
    age: Number(o.age) || 0,
    phone: String(o.phone || ''),
    area: String(o.area || ''),
    source: String(o.source || ''),
    need: String(o.need || ''),
    band: isBand(o.band) ? o.band : 'moderate',
    stage: isStage(o.stage) ? o.stage : 'received',
    receivedAt: okDate(o.receivedAt as string) ? String(o.receivedAt) : new Date().toISOString(),
    stageAt: o.stageAt && typeof o.stageAt === 'object' ? (o.stageAt as Case['stageAt']) : {},
    assessor: String(o.assessor || ''),
    appointment: String(o.appointment || ''),
    service: String(o.service || ''),
    hours: Number(o.hours) || 0,
    outcome: o.outcome && typeof o.outcome === 'object' ? (o.outcome as Case['outcome']) : null,
    advice: String(o.advice || ''),
    checkin: o.checkin && typeof o.checkin === 'object' ? (o.checkin as Case['checkin']) : null,
    ciPast: Array.isArray(o.ciPast) ? (o.ciPast as Case['ciPast']) : [],
    changes: Array.isArray(o.changes) ? (o.changes as Case['changes']) : [],
    stop: o.stop && typeof o.stop === 'object' ? (o.stop as Case['stop']) : null,
    closed: o.closed && typeof o.closed === 'object' ? (o.closed as Case['closed']) : null,
    prep: o.prep && typeof o.prep === 'object' ? (o.prep as Case['prep']) : null,
    recorded: o.recorded && typeof o.recorded === 'object' && !Array.isArray(o.recorded) ? (o.recorded as Case['recorded']) : {},
    log: Array.isArray(o.log) ? (o.log as Case['log']) : [],
    texts: Array.isArray(o.texts) ? (o.texts as Case['texts']) : [],
    updatedAt: String(o.updatedAt || ''),
  }
  return c.ref ? c : null
}
