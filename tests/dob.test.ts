import { describe, expect, it } from 'vitest'
import { missingWords, readDob } from '@/lib/dob'

const today = '2026-12-09'
const read = (d: string, m: string, y: string) => readDob(d, m, y, today)

describe('reading a date of birth', () => {
  it('accepts a real date in the past', () => {
    expect(read('14', '3', '1948')).toEqual({ ok: true, ymd: '1948-03-14' })
    expect(read('07', '09', '1960')).toEqual({ ok: true, ymd: '1960-09-07' })
    expect(read(' 1 ', ' 1 ', ' 1950 ')).toEqual({ ok: true, ymd: '1950-01-01' })
  })

  it('accepts month names, as the GOV.UK guidance asks', () => {
    expect(read('14', 'March', '1948')).toEqual({ ok: true, ymd: '1948-03-14' })
    expect(read('14', 'mar', '1948')).toEqual({ ok: true, ymd: '1948-03-14' })
    expect(read('2', 'Sept', '1951')).toEqual({ ok: true, ymd: '1951-09-02' })
    expect(read('2', 'ma', '1951').ok).toBe(false)
  })

  it('says when nothing was entered', () => {
    expect(read('', '', '')).toEqual({ ok: false, problem: { kind: 'empty', parts: ['day', 'month', 'year'] } })
  })

  it('names the missing parts first', () => {
    expect(read('14', '', '1948')).toEqual({ ok: false, problem: { kind: 'missing', parts: ['month'] } })
    expect(read('', '', '1948')).toEqual({ ok: false, problem: { kind: 'missing', parts: ['day', 'month'] } })
    expect(missingWords(['month'])).toBe('a month')
    expect(missingWords(['day', 'month'])).toBe('a day and month')
    expect(missingWords(['day', 'month', 'year'])).toBe('a day, month and year')
  })

  it('asks for a 4 number year', () => {
    expect(read('14', '3', '48')).toEqual({ ok: false, problem: { kind: 'year', parts: ['year'] } })
    expect(read('14', '3', 'abcd')).toEqual({ ok: false, problem: { kind: 'year', parts: ['year'] } })
  })

  it('turns away dates that do not exist', () => {
    expect(read('31', '4', '1950')).toMatchObject({ ok: false, problem: { kind: 'real' } })
    expect(read('29', '2', '1951')).toMatchObject({ ok: false, problem: { kind: 'real' } })
    expect(read('29', '2', '1952')).toEqual({ ok: true, ymd: '1952-02-29' })
    expect(read('14', '13', '1948')).toEqual({ ok: false, problem: { kind: 'real', parts: ['month'] } })
    expect(read('0', '3', '1948')).toEqual({ ok: false, problem: { kind: 'real', parts: ['day'] } })
    expect(read('14', '3', '1800')).toEqual({ ok: false, problem: { kind: 'real', parts: ['year'] } })
  })

  it('turns away today and the future', () => {
    expect(read('9', '12', '2026')).toMatchObject({ ok: false, problem: { kind: 'past' } })
    expect(read('1', '1', '2030')).toMatchObject({ ok: false, problem: { kind: 'past' } })
    expect(read('8', '12', '2026')).toEqual({ ok: true, ymd: '2026-12-08' })
  })
})
