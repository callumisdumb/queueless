import { describe, expect, it } from 'vitest'
import { FIELD_REASONS } from '@/content/systems'
import { COPIED_FIELDS, dobCheck, textsBetween, toRecord } from '@/lib/connector'
import type { CaseStatus, StatusRecord } from '@/lib/types'
import { NOW } from './helpers'

const REF = 'K7MR4QXA'
const base: CaseStatus = {
  ref: REF,
  dob: '1948-03-14',
  receivedOn: '2026-10-28',
  stage: 'booked',
  stageOn: { received: '2026-10-28', waiting: '2026-11-01', allocated: '2026-11-20', booked: '2026-12-01' },
  visit: { at: '2026-12-10T14:00:00.000Z', kind: 'home' },
  checkin: null,
  closed: null,
  updatedOn: '2026-12-01',
}

/* What a careless supplier might send alongside the status, all of which must be dropped. */
const LEAKS = {
  name: 'Margaret Lennox',
  phone: '07700 900 412',
  address: '14 Burnside Road, Marrowfield',
  need: 'Finding it hard to wash and dress since a fall',
  referredBy: 'GP practice',
  priority: 'Urgent',
  worker: 'Aileen Moffat',
  notes: 'Daughter worried about her memory',
  caseId: 'SM104211',
}

describe('the connector copies only the allowed fields', () => {
  it('keeps exactly the listed fields, whatever the case system sends', () => {
    const leaky = { ...base, ...LEAKS, visit: { ...base.visit, address: LEAKS.address, worker: LEAKS.worker }, closed: null } as unknown as CaseStatus
    const rec = toRecord(leaky, null, NOW)
    expect(Object.keys(rec).sort()).toEqual([...COPIED_FIELDS].sort())
    expect(Object.keys(rec.visit!).sort()).toEqual(['at', 'kind'])
    const json = JSON.stringify(rec)
    for (const value of Object.values(LEAKS)) expect(json).not.toContain(value)
  })

  it('never stores the date of birth, only a keyed hash of it', () => {
    const rec = toRecord(base, null, NOW)
    const json = JSON.stringify(rec)
    expect(json).not.toContain('1948')
    expect(rec.dobCheck).toBe(dobCheck(REF, '1948-03-14'))
    expect(rec.dobCheck).not.toBe(dobCheck(REF, '1948-03-15'))
    expect(rec.dobCheck).not.toBe(dobCheck('HB2T9WNF', '1948-03-14'))
  })

  it('drops extra detail inside a closed request', () => {
    const rec = toRecord({ ...base, closed: { on: '2026-12-02', reason: 'other', note: 'Moved into a care home' } } as unknown as CaseStatus, null, NOW)
    expect(rec.closed).toEqual({ on: '2026-12-02', reason: 'other' })
  })

  it('refuses values that are not on the list', () => {
    const rec = toRecord({ ...base, stage: 'eligible', closed: { on: '2026-12-02', reason: 'risk too high' } } as unknown as CaseStatus, null, NOW)
    expect(rec.stage).toBe('received')
    expect(rec.closed).toBeNull()
    expect(rec.visit).toBeNull()
  })

  it('only keeps a visit while the request is at the booked stage', () => {
    expect(toRecord({ ...base, stage: 'assessed' }, null, NOW).visit).toBeNull()
  })

  it('keeps a check-in closed once the person has answered it', () => {
    const src = { ...base, stage: 'waiting' as const, visit: null, checkin: { askedOn: '2026-12-03', dueOn: '2026-12-17' } }
    const answered: StatusRecord = { ...toRecord(src, null, NOW), sent: [{ kind: 'checkin-yes', at: '2026-12-04T10:00:00.000Z' }] }
    expect(toRecord(src, null, NOW).checkin).toEqual({ askedOn: '2026-12-03', dueOn: '2026-12-17' })
    expect(toRecord(src, answered, NOW).checkin).toBeNull()
  })

  it('has a reason written down for every field it copies', () => {
    for (const field of COPIED_FIELDS) expect(FIELD_REASONS[field], field).toBeTruthy()
  })
})

describe('texts are due when', () => {
  const rec = (over: Partial<StatusRecord>): StatusRecord => ({ ...toRecord({ ...base, stage: 'waiting', visit: null }, null, NOW), ...over })

  it('a new request arrives, but not when an old one is first seen', () => {
    expect(textsBetween(null, rec({ stage: 'received' }))).toEqual(['received'])
    expect(textsBetween(null, rec({ stage: 'waiting' }))).toEqual([])
  })

  it('a worker is assigned, a visit is booked or moved, or the question is asked', () => {
    expect(textsBetween(rec({ stage: 'waiting' }), rec({ stage: 'allocated' }))).toEqual(['allocated'])
    const visit = { at: '2026-12-10T14:00:00.000Z', kind: 'home' as const }
    expect(textsBetween(rec({ stage: 'allocated' }), rec({ stage: 'booked', visit }))).toEqual(['booked'])
    expect(textsBetween(rec({ stage: 'booked', visit }), rec({ stage: 'booked', visit: { ...visit, at: '2026-12-11T10:00:00.000Z' } }))).toEqual(['booked'])
    expect(textsBetween(rec({ stage: 'booked', visit }), rec({ stage: 'booked', visit }))).toEqual([])
    expect(textsBetween(rec({}), rec({ checkin: { askedOn: '2026-12-03', dueOn: '2026-12-17' } }))).toEqual(['checkin'])
  })

  it('a request closes, and not again after that', () => {
    const closed = { on: '2026-12-05', reason: 'not-needed' as const }
    expect(textsBetween(rec({}), rec({ closed }))).toEqual(['closed'])
    expect(textsBetween(rec({ closed }), rec({ closed }))).toEqual([])
    expect(textsBetween(rec({ closed }), rec({}))).toEqual([])
  })
})
