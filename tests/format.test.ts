import { describe, expect, it } from 'vitest'
import { daysBetween, fmtDate, fmtDay, fmtHours, fmtLong, fmtStamp, fmtTime, isoToUkLocal, listNames, people, ukLocalToIso } from '@/lib/format'

describe('dates are shown in UK time whatever the server clock says', () => {
  it('shows winter times as GMT', () => {
    expect(fmtTime('2026-12-11T14:00:00.000Z')).toBe('2:00pm')
    expect(fmtDate('2026-12-11T14:00:00.000Z')).toBe('Fri 11 Dec')
    expect(fmtDay('2026-12-11T14:00:00.000Z')).toBe('11 Dec')
    expect(fmtLong('2026-12-11T14:00:00.000Z')).toBe('Friday 11 December')
    expect(fmtStamp('2026-12-11T09:05:00.000Z')).toBe('11 Dec, 9:05am')
  })

  it('shows summer times an hour ahead of UTC', () => {
    expect(fmtTime('2026-07-01T09:30:00.000Z')).toBe('10:30am')
    expect(fmtTime('2026-07-01T23:30:00.000Z')).toBe('12:30am')
    expect(fmtDay('2026-07-01T23:30:00.000Z')).toBe('2 Jul')
  })

  it('never throws on a missing date', () => {
    expect(fmtDate('')).toBe('a date to be confirmed')
    expect(fmtLong(undefined)).toBe('a date we will confirm')
    expect(fmtTime('not a date')).toBe('')
  })
})

describe('counting days', () => {
  it('counts calendar days, not 24 hour blocks', () => {
    expect(daysBetween('2026-12-08T23:50:00.000Z', '2026-12-09T00:10:00.000Z')).toBe(1)
    expect(daysBetween('2026-12-09T00:10:00.000Z', '2026-12-09T23:50:00.000Z')).toBe(0)
  })

  it('uses the UK date in summer, when UTC is still on the day before', () => {
    expect(daysBetween('2026-07-01T22:30:00.000Z', '2026-07-01T23:30:00.000Z')).toBe(1)
  })

  it('is not thrown by the clocks changing', () => {
    expect(daysBetween('2026-03-27T12:00:00.000Z', '2026-03-30T12:00:00.000Z')).toBe(3)
    expect(daysBetween('2026-10-23T12:00:00.000Z', '2026-10-26T12:00:00.000Z')).toBe(3)
  })

  it('never goes negative', () => {
    expect(daysBetween('2026-12-10T12:00:00.000Z', '2026-12-09T12:00:00.000Z')).toBe(0)
  })
})

describe('the visit time a worker types is read as UK time', () => {
  it('reads a winter time as GMT', () => {
    expect(ukLocalToIso('2026-12-11T14:00')).toBe('2026-12-11T14:00:00.000Z')
  })
  it('reads a summer time as an hour ahead of UTC', () => {
    expect(ukLocalToIso('2026-07-01T10:30')).toBe('2026-07-01T09:30:00.000Z')
  })
  it('round trips', () => {
    expect(isoToUkLocal('2026-07-01T09:30:00.000Z')).toBe('2026-07-01T10:30')
    expect(isoToUkLocal(ukLocalToIso('2026-12-11T14:00') as string)).toBe('2026-12-11T14:00')
  })
  it('refuses nonsense', () => {
    expect(ukLocalToIso('')).toBeNull()
    expect(ukLocalToIso('tomorrow')).toBeNull()
  })
  it('refuses a date that is not in the calendar', () => {
    expect(ukLocalToIso('2026-02-31T10:30')).toBeNull()
    expect(ukLocalToIso('2026-13-01T10:30')).toBeNull()
    expect(ukLocalToIso('2026-06-15T25:00')).toBeNull()
  })
  it('handles the nights the clocks change', () => {
    /* 29 March 2026: 1am becomes 2am, so 1:30am never happens. */
    expect(ukLocalToIso('2026-03-29T00:30')).toBe('2026-03-29T00:30:00.000Z')
    expect(ukLocalToIso('2026-03-29T01:30')).toBeNull()
    expect(ukLocalToIso('2026-03-29T02:30')).toBe('2026-03-29T01:30:00.000Z')
    /* 25 October 2026: 2am becomes 1am, so 1:30am happens twice. Either reading is a real time. */
    expect(ukLocalToIso('2026-10-25T00:30')).toBe('2026-10-24T23:30:00.000Z')
    expect(['2026-10-25T00:30:00.000Z', '2026-10-25T01:30:00.000Z']).toContain(ukLocalToIso('2026-10-25T01:30'))
    expect(ukLocalToIso('2026-10-25T02:30')).toBe('2026-10-25T02:30:00.000Z')
  })
})

describe('small helpers', () => {
  it('writes hours without a pointless decimal', () => {
    expect(fmtHours(21)).toBe('21')
    expect(fmtHours(10.5)).toBe('10.5')
    expect(fmtHours('')).toBe('0')
  })
  it('counts people in plain English', () => {
    expect(people(1)).toBe('1 person')
    expect(people(3)).toBe('3 people')
  })
  it('lists names the way a person would say them', () => {
    expect(listNames(['A'])).toBe('A')
    expect(listNames(['A', 'B'])).toBe('A and B')
    expect(listNames(['A', 'B', 'C'])).toBe('A, B and C')
    expect(listNames(['A', 'B', 'C', 'D', 'E'])).toBe('A, B, C and 2 more')
  })
})
