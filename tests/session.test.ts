import { describe, expect, it } from 'vitest'
import { Brake } from '@/lib/limits'
import { newPersonSession, newStaffSession, readPersonSession, safeNext, staffSessionValid } from '@/lib/session'

const NOW = Date.UTC(2026, 11, 9, 12)
const REF = 'K7MR4QXA'

describe('the person sign-in cookie', () => {
  it('is valid for 20 minutes', () => {
    const { value } = newPersonSession(REF, NOW)
    expect(readPersonSession(value, NOW + 19 * 60_000)).toEqual({ state: 'valid', ref: REF })
    expect(readPersonSession(value, NOW + 21 * 60_000)).toEqual({ state: 'expired' })
  })

  it('cannot be changed or made up', () => {
    const { value } = newPersonSession(REF, NOW)
    const [, exp, sig] = value.split('.')
    expect(readPersonSession(`HB2T9WNF.${exp}.${sig}`, NOW)).toEqual({ state: 'none' })
    expect(readPersonSession(`${REF}.${Number(exp) + 3_600_000}.${sig}`, NOW)).toEqual({ state: 'none' })
    expect(readPersonSession(`${REF}.${exp}.x${sig.slice(1)}`, NOW)).toEqual({ state: 'none' })
    expect(readPersonSession('', NOW)).toEqual({ state: 'none' })
    expect(readPersonSession(undefined, NOW)).toEqual({ state: 'none' })
  })

  it('holds nothing but the reference, the expiry and the signature', () => {
    const { value } = newPersonSession(REF, NOW)
    expect(value.split('.')).toHaveLength(3)
    expect(value.startsWith(`${REF}.`)).toBe(true)
  })
})

describe('the staff sign-in cookie', () => {
  it('lasts 8 hours and cannot be made up', () => {
    const { value } = newStaffSession(NOW)
    expect(staffSessionValid(value, NOW + 7 * 3_600_000)).toBe(true)
    expect(staffSessionValid(value, NOW + 9 * 3_600_000)).toBe(false)
    expect(staffSessionValid(`${NOW + 3_600_000}.${value.split('.')[1]}`, NOW)).toBe(false)
  })

  it('only sends people on to staff pages on this site', () => {
    expect(safeNext('/staff/wording')).toBe('/staff/wording')
    expect(safeNext('/case-system/SM104211')).toBe('/case-system/SM104211')
    expect(safeNext('/staff/wording?g=texts')).toBe('/staff/wording?g=texts')
    expect(safeNext('https://evil.example/staff')).toBe('/staff')
    expect(safeNext('//evil.example')).toBe('/staff')
    expect(safeNext('/status')).toBe('/staff')
    expect(safeNext('/staff/sign-in')).toBe('/staff')
  })
})

describe('the brakes on guessing', () => {
  it('stop tries after the limit, then let go after the window', () => {
    const brake = new Brake(3, 60_000)
    expect(brake.left('a', NOW)).toBe(3)
    brake.fail('a', NOW)
    brake.fail('a', NOW + 1000)
    expect(brake.blocked('a', NOW + 2000)).toBe(false)
    expect(brake.left('a', NOW + 2000)).toBe(1)
    brake.fail('a', NOW + 2000)
    expect(brake.blocked('a', NOW + 3000)).toBe(true)
    expect(brake.blocked('b', NOW + 3000)).toBe(false)
    expect(brake.blocked('a', NOW + 61_000)).toBe(false)
  })
})
