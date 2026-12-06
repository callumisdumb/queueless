/**
 * Dates and times, always in UK time whatever the server's clock is set to,
 * and written the way the GOV.UK style guide writes them: 10 December 2026, 2pm, 2:30pm, midday.
 */
const TZ = 'Europe/London'
export const DAY = 86_400_000

/** A calendar date as YYYY-MM-DD. */
export type Ymd = string

export const isYmd = (s: unknown): s is Ymd => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`))
export const isInstant = (s: unknown): s is string => typeof s === 'string' && s.length > 10 && !Number.isNaN(Date.parse(s))

function parts(ms: number, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {}
  for (const p of new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...options }).formatToParts(new Date(ms))) {
    if (p.type !== 'literal') out[p.type] = p.value
  }
  return out
}

/** The UK calendar date of an instant. */
export function ukDate(ms: number): Ymd {
  const p = parts(ms, { year: 'numeric', month: '2-digit', day: '2-digit' })
  return `${p.year}-${p.month}-${p.day}`
}

/* A plain date is read at midday UTC, which is the same calendar day in UK time all year round. */
const noon = (ymd: Ymd) => Date.parse(`${ymd}T12:00:00Z`)

export function addDays(ymd: Ymd, days: number): Ymd {
  return new Date(noon(ymd) + days * DAY).toISOString().slice(0, 10)
}

/** Whole days from a to b. Negative when b is before a. */
export function daysFrom(a: Ymd, b: Ymd): number {
  return Math.round((noon(b) - noon(a)) / DAY)
}

const asMs = (value: Ymd | string) => (isYmd(value) ? noon(value) : Date.parse(value))

/** 10 December 2026 */
export function longDate(value: Ymd | string): string {
  const p = parts(asMs(value), { day: 'numeric', month: 'long', year: 'numeric' })
  return `${p.day} ${p.month} ${p.year}`
}

/** Thursday 10 December 2026 */
export function dayDate(value: Ymd | string): string {
  const p = parts(asMs(value), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return `${p.weekday} ${p.day} ${p.month} ${p.year}`
}

/** Thursday 10 December, for text messages, where every character counts. */
export function dayMonth(value: Ymd | string): string {
  const p = parts(asMs(value), { weekday: 'long', day: 'numeric', month: 'long' })
  return `${p.weekday} ${p.day} ${p.month}`
}

/** 2pm, 2:30pm, midday or midnight. */
export function clockTime(iso: string): string {
  const p = parts(Date.parse(iso), { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })
  const h = Number(p.hour)
  const m = Number(p.minute)
  if (m === 0 && h === 12) return 'midday'
  if (m === 0 && h === 0) return 'midnight'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`
}

/** How long someone has waited, in the plainest words: 3 days, 1 week, 5 weeks. */
export function waited(days: number): string {
  const d = Math.max(0, Math.floor(days))
  if (d < 14) return d === 1 ? '1 day' : `${d} days`
  const weeks = Math.floor(d / 7)
  return `${weeks} weeks`
}

/** How far UK time is ahead of UTC at a given instant, in minutes. */
function ukOffsetMinutes(ms: number): number {
  const p = parts(ms, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute))
  return Math.round((asUtc - Math.floor(ms / 60_000) * 60_000) / 60_000)
}

/** The value a datetime-local field needs to show an instant in UK time. */
export function isoToUkLocal(iso: string | number): string {
  const ms = typeof iso === 'number' ? iso : Date.parse(iso)
  const p = parts(ms, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/**
 * Turns the value of a datetime-local field, read as UK time, into an ISO timestamp.
 * Returns null for a date or time that does not exist, such as 31 February, or 1:30am on the night the clocks go forward.
 */
export function ukLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local || '')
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
