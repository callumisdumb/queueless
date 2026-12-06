/**
 * The text messages. Each one says only that something has changed and where to look.
 *
 * Texts never include a name, a reference number, a date of birth or anything about why someone asked
 * for help. A text can reach the wrong person, for example when a phone number has been passed on, so a
 * text must make sense to a stranger without telling them anything private. Links are written out in full
 * and texts never ask for personal details, so they are easy to tell apart from scam texts.
 */
import { clockTime, dayMonth } from './dates'
import type { StatusRecord } from './types'
import type { T, WordKey } from './wording'

export const TEXT_KINDS = ['received', 'allocated', 'booked', 'checkin', 'closed'] as const
export type TextKind = (typeof TEXT_KINDS)[number]

export function textFor(kind: TextKind, t: T, rec: Pick<StatusRecord, 'visit' | 'checkin'>, link: string): string {
  const key = `sms.${kind}` as WordKey
  if (kind === 'booked' && rec.visit) return t(key, { link, date: dayMonth(rec.visit.at), time: clockTime(rec.visit.at) })
  if (kind === 'checkin' && rec.checkin) return t(key, { link, date: dayMonth(rec.checkin.dueOn) })
  return t(key, { link })
}
