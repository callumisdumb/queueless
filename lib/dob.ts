/**
 * Reading a date of birth from the three boxes of a GOV.UK date input, with the error messages the
 * GOV.UK Design System asks for: missing parts first, then impossible dates, then dates in the future.
 */
import type { Ymd } from './dates'

export type Part = 'day' | 'month' | 'year'

export type DobProblem =
  | { kind: 'empty'; parts: Part[] }
  | { kind: 'missing'; parts: Part[] }
  | { kind: 'year'; parts: Part[] }
  | { kind: 'real'; parts: Part[] }
  | { kind: 'past'; parts: Part[] }

export type DobResult = { ok: true; ymd: Ymd } | { ok: false; problem: DobProblem }

const MONTHS = 'january february march april may june july august september october november december'.split(' ')

/** A month as a number, or as a name such as "March", "mar" or "sept", which the GOV.UK guidance says to accept. */
function monthNumber(raw: string): number {
  if (/^\d{1,2}$/.test(raw)) return Number(raw)
  const word = raw.toLowerCase().replace(/\.$/, '')
  if (word.length < 3) return NaN
  const i = MONTHS.findIndex((name) => name.startsWith(word))
  return i >= 0 ? i + 1 : NaN
}

export function readDob(dayRaw: unknown, monthRaw: unknown, yearRaw: unknown, today: Ymd): DobResult {
  const day = String(dayRaw ?? '').trim()
  const month = String(monthRaw ?? '').trim()
  const year = String(yearRaw ?? '').trim()
  const given: Record<Part, string> = { day, month, year }
  const missing = (['day', 'month', 'year'] as Part[]).filter((p) => !given[p])
  if (missing.length === 3) return { ok: false, problem: { kind: 'empty', parts: missing } }
  if (missing.length) return { ok: false, problem: { kind: 'missing', parts: missing } }

  if (!/^\d+$/.test(year) || year.length !== 4) {
    /* Letters or a 2 number year. A real year has 4 numbers. */
    return { ok: false, problem: { kind: 'year', parts: ['year'] } }
  }
  const d = /^\d{1,2}$/.test(day) ? Number(day) : NaN
  const m = monthNumber(month)
  const y = Number(year)
  const wrong: Part[] = []
  if (!(d >= 1 && d <= 31)) wrong.push('day')
  if (!(m >= 1 && m <= 12)) wrong.push('month')
  if (y < 1900) wrong.push('year')
  if (wrong.length) return { ok: false, problem: { kind: 'real', parts: wrong } }

  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    /* 31 April or 29 February in a year that is not a leap year. */
    return { ok: false, problem: { kind: 'real', parts: ['day', 'month', 'year'] } }
  }
  const ymd = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  if (ymd >= today) return { ok: false, problem: { kind: 'past', parts: ['day', 'month', 'year'] } }
  return { ok: true, ymd }
}

/** "a day", "a month and year", "a day, month and year". */
export function missingWords(parts: Part[]): string {
  if (parts.length === 1) return `a ${parts[0]}`
  return `a ${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
}
