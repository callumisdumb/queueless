/**
 * Dates and numbers, always shown in UK time whatever the server's clock is set to.
 */
const TZ = 'Europe/London'
export const DAY = 86_400_000

export const okDate = (s?: string | null): s is string => !!s && !Number.isNaN(new Date(s).getTime())

function parts(ms: number, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {}
  for (const p of new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...options }).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = p.value
  }
  return out
}

/** Fri 11 Dec */
export function fmtDate(s?: string | null): string {
  if (!okDate(s)) return 'a date to be confirmed'
  const p = parts(new Date(s).getTime(), { weekday: 'short', day: 'numeric', month: 'short' })
  return `${p.weekday} ${p.day} ${p.month}`
}

/** 11 Dec */
export function fmtDay(s?: string | null): string {
  if (!okDate(s)) return ''
  const p = parts(new Date(s).getTime(), { day: 'numeric', month: 'short' })
  return `${p.day} ${p.month}`
}

/** Friday 11 December */
export function fmtLong(s?: string | null): string {
  if (!okDate(s)) return 'a date we will confirm'
  const p = parts(new Date(s).getTime(), { weekday: 'long', day: 'numeric', month: 'long' })
  return `${p.weekday} ${p.day} ${p.month}`
}

/** 2:00pm */
export function fmtTime(s?: string | null): string {
  if (!okDate(s)) return ''
  const p = parts(new Date(s).getTime(), { hour: 'numeric', minute: '2-digit', hour12: true })
  return `${p.hour}:${p.minute}${(p.dayPeriod || '').toLowerCase().replace(/[^apm]/g, '')}`
}

/** 11 Dec, 2:00pm */
export function fmtStamp(s?: string | null): string {
  return okDate(s) ? `${fmtDay(s)}, ${fmtTime(s)}` : ''
}

export function fmtHours(h: number | string): string {
  const n = Number(h) || 0
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

/** The calendar day in UK time, as a number of whole days, so two instants can be compared by date. */
function ukDayNumber(value: string | number): number {
  const ms = typeof value === 'number' ? value : new Date(value).getTime()
  const p = parts(ms, { year: 'numeric', month: 'numeric', day: 'numeric' })
  return Math.round(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)) / DAY)
}

/** Whole calendar days from a to b in UK time. Never negative. */
export function daysBetween(a: string | number, b: string | number): number {
  return Math.max(0, ukDayNumber(b) - ukDayNumber(a))
}

/** How far UK time is ahead of UTC at a given instant, in minutes. */
function ukOffsetMinutes(ms: number): number {
  const p = parts(ms, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute))
  return Math.round((asUtc - Math.floor(ms / 60_000) * 60_000) / 60_000)
}

/**
 * Turns the value of a datetime-local field, read as UK time, into an ISO timestamp.
 * Returns null for a date or time that does not exist, such as 31 February, or 1:30am on the night the clocks go forward.
 */
export function ukLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local || '')
  if (!m) return null
  const wanted = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`
  const guess = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]))
  if (Number.isNaN(guess)) return null
  /* Try the clock offset at the guess, then the offset at that answer. One of the two is right unless the time does not exist. */
  const first = guess - ukOffsetMinutes(guess) * 60_000
  for (const ms of [first, guess - ukOffsetMinutes(first) * 60_000]) {
    if (isoToUkLocal(ms) === wanted) return new Date(ms).toISOString()
  }
  return null
}

/** The value a datetime-local field needs to show an instant in UK time. */
export function isoToUkLocal(iso: string | number): string {
  const ms = typeof iso === 'number' ? iso : new Date(iso).getTime()
  const p = parts(ms, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const people = (n: number) => (n === 1 ? '1 person' : `${n} people`)
export const firstName = (name: string) => String(name || '').trim().split(/\s+/)[0] || ''
export const lowerFirst = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : '')

export function listNames(names: string[]): string {
  if (names.length < 2) return names[0] || ''
  if (names.length > 4) return `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
