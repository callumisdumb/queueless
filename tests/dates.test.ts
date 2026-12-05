import { describe, expect, it } from 'vitest'
import { addDays, clockTime, dayDate, dayMonth, daysFrom, isoToUkLocal, longDate, ukDate, ukLocalToIso, waited } from '@/lib/dates'

describe('dates and times in the GOV.UK style', () => {
  it('writes dates without ordinals', () => {
    expect(longDate('2026-12-01')).toBe('1 December 2026')
    expect(dayDate('2026-12-10')).toBe('Thursday 10 December 2026')
    expect(dayMonth('2026-12-10')).toBe('Thursday 10 December')
  })

  it('writes times as people say them', () => {
    expect(clockTime('2026-12-10T14:00:00Z')).toBe('2pm')
    expect(clockTime('2026-12-10T14:30:00Z')).toBe('2:30pm')
    expect(clockTime('2026-12-10T09:05:00Z')).toBe('9:05am')
    expect(clockTime('2026-12-10T12:00:00Z')).toBe('midday')
    expect(clockTime('2026-12-10T00:00:00Z')).toBe('midnight')
  })

  it('uses UK time in summer', () => {
    expect(clockTime('2026-07-01T13:00:00Z')).toBe('2pm')
    expect(ukDate(Date.parse('2026-07-01T23:30:00Z'))).toBe('2026-07-02')
  })

  it('counts waits in days, then weeks', () => {
    expect(waited(0)).toBe('0 days')
    expect(waited(1)).toBe('1 day')
    expect(waited(13)).toBe('13 days')
    expect(waited(14)).toBe('2 weeks')
    expect(waited(38)).toBe('5 weeks')
  })

  it('adds and counts days across the clock change', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(daysFrom('2026-03-28', '2026-03-30')).toBe(2)
    expect(daysFrom('2026-12-09', '2026-12-01')).toBe(-8)
  })

  it('reads a datetime field as UK time, and refuses a time that does not exist', () => {
    expect(ukLocalToIso('2026-07-01T14:00')).toBe('2026-07-01T13:00:00.000Z')
    expect(ukLocalToIso('2026-12-01T14:00')).toBe('2026-12-01T14:00:00.000Z')
    expect(ukLocalToIso('2026-03-29T01:30')).toBeNull()
    expect(ukLocalToIso('2026-02-31T10:00')).toBeNull()
    expect(ukLocalToIso('nonsense')).toBeNull()
    expect(isoToUkLocal('2026-07-01T13:00:00.000Z')).toBe('2026-07-01T14:00')
  })
})
