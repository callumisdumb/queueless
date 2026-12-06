/**
 * The whole loop, with real database files: the demo case system, the connector and Queueless's store.
 * The most important test here reads the Queueless database file byte by byte and checks that none of
 * the personal details held in the case system have found their way into it.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { refOf } from '@/content/demo'
import { assignWorker, bookVisit, closeRequest, resetDemo } from '@/lib/case-system/actions'
import { getPersonByRef, listPeople } from '@/lib/case-system/store'
import { checkDetails } from '@/lib/check'
import { purgeClosed, sendMessage } from '@/lib/connector'
import { addDays, ukDate, ukLocalToIso } from '@/lib/dates'
import { closeAll } from '@/lib/db'
import { brakes } from '@/lib/limits'
import { getRecord, listOutgoing } from '@/lib/store'
import { makeT } from '@/lib/wording'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'queueless-flow-'))
const dbFile = path.join(dir, 'queueless.db')
process.env.QUEUELESS_DB = dbFile

const t = makeT()
const MARGARET = refOf('K7MR4QX')
const ROBERT = refOf('W3NC8RJ')
const AGNES = refOf('R8JK5DW')
const THOMAS = refOf('CZ9F3HS')
const DAVID = refOf('E5YB4NQ')

/** Everything in the Queueless database files, as text. Closing first writes everything into the main file. */
function queuelessBytes(): string {
  closeAll()
  return [dbFile, `${dbFile}-wal`]
    .filter((f) => fs.existsSync(f))
    .map((f) => fs.readFileSync(f).toString('latin1'))
    .join('\n')
}

beforeAll(() => resetDemo())
afterAll(() => {
  closeAll()
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('what reaches the Queueless database', () => {
  it('has a record for everyone in the demo case system', () => {
    for (const p of listPeople()) expect(getRecord(p.ref), p.name).not.toBeNull()
  })

  it('holds no name, date of birth, phone, address, reason, referrer, priority or worker', () => {
    const people = listPeople()
    const bytes = queuelessBytes()
    for (const p of people) {
      for (const value of [p.name, p.dob, p.phone, p.address, p.need, p.referredBy, p.id, ...(p.worker ? [p.worker] : [])]) {
        expect(bytes.includes(value), `${p.name}: ${value}`).toBe(false)
      }
    }
    for (const key of ['"name"', '"dob"', '"phone"', '"address"', '"need"', '"referredBy"', '"priority"', '"worker"']) expect(bytes).not.toContain(key)
  })

  it('would have caught them: the case system file does hold them', () => {
    closeAll()
    const bytes = fs.readFileSync(path.join(dir, 'demo-case-system.db')).toString('latin1') + (fs.existsSync(path.join(dir, 'demo-case-system.db-wal')) ? fs.readFileSync(path.join(dir, 'demo-case-system.db-wal')).toString('latin1') : '')
    expect(bytes).toContain('Margaret Lennox')
  })
})

describe('messages from people', () => {
  const words = 'I had a fall on Tuesday and my daughter is staying with me now.'

  it('go to the case system, and Queueless keeps only the kind and the time', () => {
    expect(sendMessage(MARGARET, 'changed', words, true)).toBe('sent')
    expect(listOutgoing()).toEqual([])
    expect(getPersonByRef(MARGARET)!.inbox[0]).toMatchObject({ kind: 'changed', text: words, phoneBack: true, read: false })
    const rec = getRecord(MARGARET)!
    expect(rec.sent[0]).toMatchObject({ kind: 'changed' })
    expect(JSON.stringify(rec)).not.toContain('fall')
    expect(queuelessBytes()).not.toContain('daughter is staying')
  })

  it('are only passed on once when a form is sent twice', () => {
    expect(sendMessage(MARGARET, 'changed', words, true)).toBe('repeat')
    expect(getPersonByRef(MARGARET)!.inbox.filter((m) => m.text === words)).toHaveLength(1)
  })

  it('answer the check-in in both places', () => {
    expect(getRecord(MARGARET)!.checkin).not.toBeNull()
    expect(sendMessage(MARGARET, 'checkin-no', '', null)).toBe('sent')
    expect(getRecord(MARGARET)!.checkin).toBeNull()
    expect(getPersonByRef(MARGARET)!.checkin).toMatchObject({ reply: 'no', by: 'online' })
    expect(sendMessage(MARGARET, 'checkin-yes', '', null)).toBe('not-asked')
  })

  it('are refused once a request has closed', () => {
    expect(sendMessage(THOMAS, 'changed', 'Hello', false)).toBe('closed')
  })
})

describe('texts', () => {
  it('are sent to the number in the case system when a worker is assigned', () => {
    const david = getPersonByRef(DAVID)!
    const before = david.texts.length
    expect(assignWorker(david.id, 'Kofi Mensah')).toBe(true)
    const after = getPersonByRef(DAVID)!
    expect(after.texts).toHaveLength(before + 1)
    expect(after.texts[0].to).toBe(david.phone)
    expect(after.texts[0].body).toContain('a worker now has your request')
    expect(after.texts[0].body).not.toContain(david.name.split(' ')[0])
    expect(after.texts[0].body).not.toContain(DAVID)
  })

  it('give the date and time of a booking', () => {
    const robert = getPersonByRef(ROBERT)!
    const day = addDays(ukDate(Date.now()), 7)
    expect(bookVisit(robert.id, ukLocalToIso(`${day}T10:30`)!, 'phone')).toBe(true)
    expect(getPersonByRef(ROBERT)!.texts[0].body).toMatch(/your assessment is on \w+day \d+ \w+ at 10:30am/)
    expect(getRecord(ROBERT)!.visit).toMatchObject({ kind: 'phone' })
  })

  it('are not sent to someone who did not agree to texts', () => {
    const agnes = getPersonByRef(AGNES)!
    expect(assignWorker(agnes.id, 'Morag Campbell')).toBe(true)
    expect(getPersonByRef(AGNES)!.texts).toHaveLength(0)
    expect(getRecord(AGNES)!.stage).toBe('allocated')
  })

  it('say when a request is closed', () => {
    const robert = getPersonByRef(ROBERT)!
    expect(closeRequest(robert.id, 'moved')).toBe(true)
    expect(getPersonByRef(ROBERT)!.texts[0].body).toContain('is closed')
    expect(getRecord(ROBERT)!.closed).toMatchObject({ reason: 'moved' })
    expect(getRecord(ROBERT)!.visit).toBeNull()
  })
})

describe('checking a reference and date of birth', () => {
  it('lets the right details in, however the reference is typed', () => {
    expect(checkDetails({ ref: 'k7mr-4qxa', day: '14', month: 'March', year: '1948' }, 'caller-a', t)).toEqual({ kind: 'ok', ref: MARGARET })
  })

  it('does not say which detail was wrong, and counts the tries', () => {
    const david = { ref: DAVID, month: '2', year: '1960' }
    const first = checkDetails({ ...david, day: '24' }, 'caller-b', t)
    expect(first).toMatchObject({ kind: 'errors', triesLeft: null })
    expect(first.kind === 'errors' && first.errors[0].text).toBe(t('check.error.noMatch'))
    expect(checkDetails({ ...david, day: '23' }, 'caller-b', t)).toMatchObject({ kind: 'errors', triesLeft: 3 })
    expect(checkDetails({ ...david, day: '22' }, 'caller-b', t)).toMatchObject({ kind: 'errors', triesLeft: 2 })
    expect(checkDetails({ ...david, day: '21' }, 'caller-b', t)).toMatchObject({ kind: 'errors', triesLeft: 1 })
    expect(checkDetails({ ...david, day: '20' }, 'caller-b', t)).toEqual({ kind: 'locked' })
    /* Even the right date of birth is refused now, from anyone, for an hour. */
    expect(checkDetails({ ...david, day: '25' }, 'caller-c', t)).toEqual({ kind: 'locked' })
    brakes().personRef.clear(DAVID)
    expect(checkDetails({ ...david, day: '25' }, 'caller-c', t)).toEqual({ kind: 'ok', ref: DAVID })
  })

  it('does not count a mistake in the format as a try', () => {
    const before = brakes().personRef.left(MARGARET)
    const result = checkDetails({ ref: 'K7MR4QXB', day: '14', month: '3', year: '1948' }, 'caller-d', t)
    expect(result).toMatchObject({ kind: 'errors', errors: [{ field: 'ref' }] })
    expect(checkDetails({ ref: MARGARET, day: '14', month: '', year: '1948' }, 'caller-d', t)).toMatchObject({ kind: 'errors', errors: [{ field: 'dob' }], dobParts: ['month'] })
    expect(brakes().personRef.left(MARGARET)).toBe(before)
  })

  it('stops one caller trying many references', () => {
    const refs = ['HB2T9WN', 'PX4D7GK', 'TQ6V2MY', 'K7MR4QX', 'W3NC8RJ'].map(refOf)
    for (let i = 0; i < 10; i++) checkDetails({ ref: refs[i % refs.length], day: String(1 + i), month: '1', year: '1900' }, 'caller-e', t)
    expect(checkDetails({ ref: MARGARET, day: '14', month: '3', year: '1948' }, 'caller-e', t)).toEqual({ kind: 'locked' })
    expect(checkDetails({ ref: MARGARET, day: '14', month: '3', year: '1948' }, 'caller-f', t)).toEqual({ kind: 'ok', ref: MARGARET })
  })
})

describe('keeping records no longer than needed', () => {
  it('deletes a closed request 28 days after it closed', () => {
    const closedOn = getRecord(THOMAS)!.closed!.on
    expect(purgeClosed(addDays(closedOn, 27))).toBe(0)
    expect(getRecord(THOMAS)).not.toBeNull()
    expect(purgeClosed(addDays(closedOn, 28))).toBeGreaterThan(0)
    expect(getRecord(THOMAS)).toBeNull()
    expect(checkDetails({ ref: THOMAS, day: '17', month: '9', year: '1951' }, 'caller-g', t)).toMatchObject({ kind: 'errors' })
  })
})
