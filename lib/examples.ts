/**
 * Stand-in values for the Wording screen, so each line can be read the way a person would see it
 * with the blanks filled in. The dates are fixed examples and go through the same formatting as real ones.
 */
import { fmtDate, fmtDay, fmtLong, fmtStamp, fmtTime } from './format'
import { DEFAULTS, type T, type Vars, type WordKey, markers } from './wording'

const VISIT = '2026-12-11T14:00:00.000Z'
const STAMP = '2026-12-09T14:15:00.000Z'

const DATE_STYLE: Partial<Record<WordKey, (iso: string) => string>> = {
  'aim.onTime': fmtLong,
  'status.received.body': fmtLong,
  'status.started.body': fmtLong,
  'sms.imported': fmtDay,
}

export function exampleVars(key: WordKey, t: T, link: (ref: string) => string): Vars {
  const booked = key === 'update.booked' || key === 'sms.booked'
  return {
    team: t('team.name'),
    org: t('team.org'),
    phone: t('team.phone'),
    hours: key === 'helpline' ? t('team.hours') : '14',
    first: 'Moira',
    need: 'Help with washing and dressing',
    when: booked ? `${fmtDate(VISIT)} at ${fmtTime(VISIT)}` : fmtStamp(STAMP),
    date: (DATE_STYLE[key] ?? fmtDate)(VISIT),
    assessor: 'Kirsty Balfour',
    assessorFirst: 'Kirsty',
    time: fmtTime(VISIT),
    risk: 'moderate',
    service: key === 'update.started' ? 'Care at home' : 'care at home',
    funded: 'critical risk only',
    advice: 'A lunch club near you has spaces on Tuesdays.',
    count: 3,
    digits: '412',
    text: 'Your assessor is back on Monday and will phone you then.',
    step: 'Assessment booked',
    link: link('QL-7H3K'),
  }
}

/** The line with its blanks filled in, or null when it has no blanks and already reads as written. */
export function example(key: WordKey, t: T, link: (ref: string) => string): string | null {
  return markers(DEFAULTS[key]).length ? t(key, exampleVars(key, t, link)) : null
}
