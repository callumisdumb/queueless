/**
 * What staff can do in the demo case system. In real life these happen in Eclipse, CareFirst or Liquidlogic,
 * as part of the team's normal work. Queueless only finds out about them through the connector.
 */
import 'server-only'
import crypto from 'node:crypto'
import { NEW_PEOPLE, WORKERS, demoPeople } from '@/content/demo'
import { syncAll, syncOne } from '../connector'
import { addDays, ukDate } from '../dates'
import { makeRef } from '../refs'
import { checkUrl, words } from '../service'
import { deleteAllRecords } from '../store'
import { type CloseReason, STAGES, type StageId, type VisitKind } from '../types'
import { changePerson, getPerson, listPeople, putPerson, replacePeople } from './store'
import type { CsPerson, Reply } from './types'

export const CLOSE_LABELS: Record<CloseReason, string> = {
  assessed: 'Assessment finished',
  'not-needed': 'Person no longer needs an assessment',
  'no-reply': 'No reply after phone calls and a letter',
  'other-help': 'Another service is better placed to help',
  moved: 'Moved to another area',
  other: 'Other reason',
}

export const STAGE_LABELS: Record<StageId, string> = {
  received: 'Received, not checked yet',
  waiting: 'On the waiting list',
  allocated: 'Assigned to a worker',
  booked: 'Assessment booked',
  assessed: 'Assessment done',
}

type Change = (p: CsPerson, today: string, at: string) => boolean

/** Applies a change to one person, records it in their history, and tells the connector so Queueless catches up. */
function act(id: string, what: string, change: Change, now = Date.now()): boolean {
  const today = ukDate(now)
  const at = new Date(now).toISOString()
  const done = changePerson({ id }, (p) => {
    if (!change(p, today, at)) return false
    p.updatedOn = today
    p.history.unshift({ at, text: what })
    return true
  })
  if (done !== true) return false
  const p = getPerson(id)
  if (p) syncOne(p.ref, { now })
  return true
}

const open = (p: CsPerson) => !p.closed

export const markChecked = (id: string) =>
  act(id, 'Request checked and added to the waiting list', (p, today) => {
    if (!open(p) || p.stage !== 'received') return false
    p.stage = 'waiting'
    p.stageOn.waiting = today
    return true
  })

export const assignWorker = (id: string, worker: string) =>
  act(id, `Assigned to ${worker}`, (p, today) => {
    if (!open(p) || p.stage !== 'waiting' || !WORKERS.includes(worker)) return false
    p.stage = 'allocated'
    p.stageOn.allocated = today
    p.worker = worker
    /* A question about still needing an assessment is only for people on the waiting list. */
    if (p.checkin && !p.checkin.reply) p.checkin = null
    return true
  })

export const bookVisit = (id: string, at: string, kind: VisitKind) =>
  act(id, 'Assessment booked', (p, today) => {
    if (!open(p) || (p.stage !== 'allocated' && p.stage !== 'booked')) return false
    if (p.visit?.at === at && p.visit.kind === kind) return false
    p.stage = 'booked'
    p.stageOn.booked = today
    p.visit = { at, kind }
    return true
  })

export const markAssessed = (id: string) =>
  act(id, 'Assessment done', (p, today) => {
    if (!open(p) || p.stage !== 'booked') return false
    p.stage = 'assessed'
    p.stageOn.assessed = today
    p.visit = null
    return true
  })

export const closeRequest = (id: string, reason: CloseReason) =>
  act(id, `Request closed: ${CLOSE_LABELS[reason].toLowerCase()}`, (p, today) => {
    if (!open(p)) return false
    p.closed = { on: today, reason }
    p.visit = null
    if (p.checkin && !p.checkin.reply) p.checkin = null
    return true
  })

export const reopenRequest = (id: string) =>
  act(id, 'Request opened again', (p) => {
    if (open(p)) return false
    p.closed = null
    return true
  })

/** Moves a request back one stage. Only for trying things out in the demo. */
export const stepBack = (id: string) =>
  act(id, 'Stage moved back (demo only)', (p) => {
    const i = STAGES.indexOf(p.stage)
    if (!open(p) || i === 0) return false
    delete p.stageOn[p.stage]
    p.stage = STAGES[i - 1]
    if (p.stage !== 'booked') p.visit = null
    if (STAGES.indexOf(p.stage) < STAGES.indexOf('allocated')) p.worker = ''
    return true
  })

export const askCheckin = (id: string) =>
  act(id, 'Asked if they still need an assessment', (p, today) => {
    if (!open(p) || p.stage !== 'waiting' || (p.checkin && !p.checkin.reply)) return false
    p.checkin = { askedOn: today, dueOn: addDays(today, 14) }
    return true
  })

export const recordReply = (id: string, reply: Reply) =>
  act(id, `Answer taken by phone: ${reply === 'yes' ? 'still needs an assessment' : reply === 'no' ? 'no longer needs an assessment' : 'not sure'}`, (p, today) => {
    if (!open(p) || !p.checkin || p.checkin.reply) return false
    p.checkin = { ...p.checkin, reply, repliedOn: today, by: 'phone' }
    return true
  })

export function markRead(id: string, messageId: string): boolean {
  return (
    changePerson({ id }, (p) => {
      const m = p.inbox.find((x) => x.id === messageId)
      if (!m || m.read) return false
      m.read = true
      return true
    }) === true
  )
}

const pick = <V>(list: V[]) => list[crypto.randomInt(list.length)]

/** Adds a made-up referral, so the demo can show what happens from the very start, including the first text. */
export function addReferral(now = Date.now()): CsPerson {
  const today = ukDate(now)
  const at = new Date(now).toISOString()
  const ids = listPeople().map((p) => Number(p.id.slice(2)) || 0)
  const year = 1935 + crypto.randomInt(50)
  const person: CsPerson = {
    id: `SM${Math.max(104_000, ...ids) + 37}`,
    ref: makeRef(),
    name: `${pick(NEW_PEOPLE.first)} ${pick(NEW_PEOPLE.last)}`,
    dob: `${year}-${String(1 + crypto.randomInt(12)).padStart(2, '0')}-${String(1 + crypto.randomInt(28)).padStart(2, '0')}`,
    phone: `07700 900 ${String(crypto.randomInt(1000)).padStart(3, '0')}`,
    address: `${1 + crypto.randomInt(80)} ${pick(NEW_PEOPLE.streets)}, ${pick(NEW_PEOPLE.towns)}`,
    need: pick(NEW_PEOPLE.needs),
    referredBy: pick(NEW_PEOPLE.referrers),
    priority: 'Standard',
    worker: '',
    textsOk: true,
    receivedOn: today,
    stage: 'received',
    stageOn: { received: today },
    visit: null,
    checkin: null,
    closed: null,
    inbox: [],
    texts: [],
    history: [{ at, text: 'Request received' }],
    updatedOn: today,
  }
  putPerson(person)
  syncOne(person.ref, { now })
  return person
}

/** Puts the demo back to how it started, in both the demo case system and Queueless. */
export function resetDemo(now = Date.now()) {
  const { t } = words()
  replacePeople(demoPeople(ukDate(now), t, checkUrl()))
  deleteAllRecords()
  syncAll({ quiet: true, now })
}
