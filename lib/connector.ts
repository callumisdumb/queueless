/**
 * The connector between Queueless and the council's case system.
 *
 * Reading: it asks the case system for the status of a request and copies a short, fixed list of fields
 * into Queueless. Everything else stays where it is. The date of birth is turned into a keyed hash on the
 * way through and never stored.
 *
 * Writing: messages from people go into an outbox, are handed to the case system, and are deleted from
 * the outbox as soon as the case system has them. The case system is the record. Queueless keeps only
 * a note of what kind of message was sent and when, so the person can see it went.
 *
 * Texts: Queueless decides when a text is due and what it says, but it does not hold phone numbers.
 * It asks the case system side to send the text to the number the case system holds.
 */
import 'server-only'
import crypto from 'node:crypto'
import { demoAdapter } from './case-system/adapter'
import { isInstant, isYmd, ukDate } from './dates'
import { type TextKind, textFor } from './notify'
import { keyedHash } from './secret'
import { removalDate } from './retention'
import { checkUrl, demoMode, words } from './service'
import { addOutgoing, allRecords, changeRecord, deleteOutgoing, deleteRecord, flushLog, getRecord, inTransaction, listOutgoing, putRecord, setSetting } from './store'
import { type CaseStatus, type MessageKind, type Outgoing, STAGES, type StageId, type StatusRecord, isCloseReason, isStage, isVisitKind } from './types'

export interface CaseSystem {
  /** What staff call it, for the connection page. */
  name: string
  /** The status of one request, or null if the case system has no such request. */
  status(ref: string): CaseStatus | null
  /** Every reference the case system wants Queueless to know about. */
  refs(): string[]
  /** Hands a message over. Returns true once the case system has it. Must be safe to call twice with the same message. */
  deliver(msg: Outgoing): boolean
  /** Sends a text to the phone number the case system holds, if the person agreed to texts. */
  sendText(ref: string, body: string, at: string): boolean
}

/** The case system in use. In demo mode it is the demo one. Without demo mode, none is connected yet. */
export function caseSystem(): CaseSystem | null {
  return demoMode() ? demoAdapter : null
}

/** The only fields copied from the case system. A test checks a record never has any other field. */
export const COPIED_FIELDS = ['ref', 'dobCheck', 'receivedOn', 'stage', 'stageOn', 'visit', 'checkin', 'closed', 'updatedOn', 'sent'] as const

export const dobCheck = (ref: string, dob: string) => keyedHash('dob', `${ref}|${dob}`)

const stageIndex = (s: StageId) => STAGES.indexOf(s)

/** How long the note that stops a message being passed on twice is kept. */
const REPEAT_MS = 2 * 60_000
const MAX_NOTES = 10

/** Builds a Queueless record from what the case system says, copying only the allowed fields and checking each one. */
export function toRecord(src: CaseStatus, previous: StatusRecord | null, now: number): StatusRecord {
  const ymd = (v: unknown, fallback: string) => (isYmd(v) ? v : fallback)
  const today = ukDate(now)
  const stage = isStage(src.stage) ? src.stage : 'received'
  const stageOn: StatusRecord['stageOn'] = {}
  for (const s of STAGES) {
    const on = src.stageOn?.[s]
    if (isYmd(on) && stageIndex(s) <= stageIndex(stage)) stageOn[s] = on
  }
  const sent = (previous?.sent ?? []).slice(0, MAX_NOTES)
  let checkin = src.checkin && isYmd(src.checkin.askedOn) && isYmd(src.checkin.dueOn) ? { askedOn: src.checkin.askedOn, dueOn: src.checkin.dueOn } : null
  /* If the person has already answered this check-in, keep it closed even before the case system has caught up. */
  if (checkin && sent.some((n) => n.kind.startsWith('checkin-') && n.at.slice(0, 10) >= checkin!.askedOn)) checkin = null
  return {
    ref: src.ref,
    dobCheck: dobCheck(src.ref, src.dob),
    receivedOn: ymd(src.receivedOn, today),
    stage,
    stageOn,
    visit: src.visit && isInstant(src.visit.at) && isVisitKind(src.visit.kind) && stage === 'booked' ? { at: src.visit.at, kind: src.visit.kind } : null,
    checkin,
    closed: src.closed && isYmd(src.closed.on) && isCloseReason(src.closed.reason) ? { on: src.closed.on, reason: src.closed.reason } : null,
    updatedOn: ymd(src.updatedOn, today),
    sent: sent.map((n) => (n.digest && now - Date.parse(n.at) > REPEAT_MS ? { kind: n.kind, at: n.at } : n)),
  }
}

/** Which texts are due because a request has changed. A request seen for the first time only gets a text if it is new. */
export function textsBetween(prev: StatusRecord | null, next: StatusRecord): TextKind[] {
  if (next.closed) return prev && !prev.closed ? ['closed'] : []
  if (!prev) return next.stage === 'received' ? ['received'] : []
  if (prev.closed) return []
  const out: TextKind[] = []
  if (next.stage === 'allocated' && stageIndex(prev.stage) < stageIndex('allocated')) out.push('allocated')
  if (next.visit && (!prev.visit || prev.visit.at !== next.visit.at || prev.visit.kind !== next.visit.kind)) out.push('booked')
  if (next.checkin && (!prev.checkin || prev.checkin.askedOn !== next.checkin.askedOn)) out.push('checkin')
  return out
}

export type SyncResult = 'updated' | 'removed' | 'unavailable'

/** Brings one request up to date from the case system, and sends any texts that are due. */
export function syncOne(ref: string, opts: { quiet?: boolean; now?: number } = {}): SyncResult {
  const cs = caseSystem()
  if (!cs) return 'unavailable'
  const now = opts.now ?? Date.now()
  const src = cs.status(ref)
  const change = inTransaction(() => {
    const prev = getRecord(ref)
    if (!src) {
      if (prev) deleteRecord(ref)
      return null
    }
    const next = toRecord(src, prev, now)
    putRecord(next)
    return { prev, next }
  })
  if (!change) return 'removed'
  if (!opts.quiet) {
    const { t } = words()
    const at = new Date(now).toISOString()
    for (const kind of textsBetween(change.prev, change.next)) cs.sendText(ref, textFor(kind, t, change.next, checkUrl()), at)
  }
  return 'updated'
}

/** Brings every request up to date. Requests the case system no longer has are deleted, and so are old closed ones. */
export function syncAll(opts: { quiet?: boolean; now?: number } = {}): { updated: number; removed: number } {
  const cs = caseSystem()
  if (!cs) return { updated: 0, removed: 0 }
  const refs = new Set(cs.refs())
  let updated = 0
  let removed = 0
  for (const ref of refs) if (syncOne(ref, opts) === 'updated') updated++
  for (const rec of allRecords()) {
    if (!refs.has(rec.ref)) {
      deleteRecord(rec.ref)
      removed++
    }
  }
  removed += purgeClosed(ukDate(opts.now ?? Date.now()))
  setSetting('lastSync', new Date(opts.now ?? Date.now()).toISOString())
  return { updated, removed }
}

/** Deletes records for requests that closed more than RETENTION_DAYS ago. */
export function purgeClosed(today: string): number {
  let n = 0
  for (const rec of allRecords()) {
    if (rec.closed && removalDate(rec.closed.on) <= today) {
      deleteRecord(rec.ref)
      n++
    }
  }
  return n
}

export type SendResult = 'sent' | 'repeat' | 'closed' | 'not-asked' | 'missing'

/**
 * Passes a message from a person to the case system.
 * The same message sent twice within 2 minutes, which is what happens when a form is sent twice, is only passed on once.
 */
export function sendMessage(ref: string, kind: MessageKind, text: string, phoneBack: boolean | null, now = Date.now()): SendResult {
  const digest = keyedHash('message', `${kind}|${phoneBack}|${text}`).slice(0, 16)
  const at = new Date(now).toISOString()
  let result = 'missing' as SendResult
  changeRecord(ref, (draft, d) => {
    const repeat = draft.sent.find((n) => n.kind === kind && n.digest === digest && now - Date.parse(n.at) < REPEAT_MS)
    if (repeat) {
      result = 'repeat'
      return false
    }
    if (draft.closed) {
      result = 'closed'
      return false
    }
    if (kind.startsWith('checkin-') && !draft.checkin) {
      result = 'not-asked'
      return false
    }
    draft.sent = [{ kind, at, digest }, ...draft.sent].slice(0, MAX_NOTES)
    if (kind.startsWith('checkin-')) draft.checkin = null
    addOutgoing({ id: crypto.randomUUID(), ref, kind, text, phoneBack, at }, d)
    result = 'sent'
    return true
  })
  if (result === 'sent') deliverOutbox()
  return result
}

/** Hands every waiting message to the case system. Messages it cannot take stay in the outbox for next time. */
export function deliverOutbox(): number {
  const cs = caseSystem()
  if (!cs) return 0
  let delivered = 0
  for (const msg of listOutgoing()) {
    let ok = false
    try {
      ok = cs.deliver(msg)
    } catch {
      ok = false
    }
    if (ok) {
      deleteOutgoing(msg.id)
      delivered++
      syncOne(msg.ref, { quiet: true })
    }
  }
  if (delivered) flushLog()
  return delivered
}
