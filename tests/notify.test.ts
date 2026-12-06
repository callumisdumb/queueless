import { describe, expect, it } from 'vitest'
import { TEXT_KINDS, textFor } from '@/lib/notify'
import { REF_ALPHABET } from '@/lib/refs'
import { textSize } from '@/lib/sms'
import { t } from './helpers'

/* The longest day and month names, and a time with minutes, to find the longest each text can get. */
const LONGEST = {
  visit: { at: '2026-09-30T09:30:00.000Z', kind: 'home' as const },
  checkin: { askedOn: '2026-09-16', dueOn: '2026-09-30' },
}
const LINK = 'https://queueless.example/check'

describe('text messages', () => {
  it('each fit in a single text, using only the basic text alphabet', () => {
    for (const kind of TEXT_KINDS) {
      const body = textFor(kind, t, LONGEST, LINK)
      expect(body, kind).not.toMatch(/\{\w+\}/)
      expect(textSize(body).odd, kind).toEqual([])
      expect(textSize(body).length, `${kind}: ${body}`).toBeLessThanOrEqual(160)
    }
  })

  it('start with the team name, so people know who sent them', () => {
    for (const kind of TEXT_KINDS) expect(textFor(kind, t, LONGEST, LINK).startsWith(`${t('team.name')}:`)).toBe(true)
  })

  it('never carry a reference number, a name or a request for personal details', () => {
    const refShape = new RegExp(`\\b[${REF_ALPHABET}]{4} ?[${REF_ALPHABET}]{4}\\b`)
    for (const kind of TEXT_KINDS) {
      const body = textFor(kind, t, LONGEST, LINK)
      expect(body, kind).not.toMatch(refShape)
      expect(body, kind).not.toMatch(/date of birth|bank|password|reply with/i)
    }
  })

  it('write the visit date and time the way people say them', () => {
    expect(textFor('booked', t, LONGEST, LINK)).toContain('Wednesday 30 September at 10:30am')
  })
})
