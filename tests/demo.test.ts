import { describe, expect, it } from 'vitest'
import { demoCases, incoming } from '@/content/demo'
import { POLICIES, POLICY_ORDER } from '@/content/policies'
import { SERVICE_STANDARD } from '@/content/standards'
import { SYSTEMS, SYSTEM_ORDER } from '@/content/systems'
import { ticketCopy } from '@/lib/person'
import { REF_PATTERN, normalise } from '@/lib/rules'
import { NOW, link, t } from './helpers'

const weekday = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' }).format(new Date(iso))

describe('the made-up people', () => {
  const all = demoCases(NOW, t, link)

  it('are twelve complete records with proper references', () => {
    expect(all).toHaveLength(12)
    for (const c of all) {
      expect(c.ref).toMatch(REF_PATTERN)
      expect(normalise(structuredClone(c), c.ref)).toEqual(c)
      expect(c.log.length).toBeGreaterThan(0)
      expect(c.phone).toMatch(/^07700 900\d{3}$/) // Ofcom's range for drama, so no real number can be rung
    }
  })

  it('never book a visit at the weekend, whatever day the demo is started on', () => {
    for (let offset = 0; offset < 7; offset++) {
      for (const c of demoCases(NOW + offset * 86_400_000, t, link)) {
        if (c.appointment) expect(['Sat', 'Sun'], `${c.name} on day ${offset}`).not.toContain(weekday(c.appointment))
      }
    }
  })

  it('each get a first text with their own link', () => {
    for (const c of all) expect(c.texts[0].body).toContain(`queueless.example/t/${c.ref}`)
  })

  it('give every stage a heading, a meaning and a next step', () => {
    for (const c of all) {
      const copy = ticketCopy(c, t, NOW)
      expect(copy.title, c.name).not.toBe('')
      expect(copy.body, c.name).not.toBe('')
      expect(copy.next, c.name).not.toBe('')
      expect(`${copy.title} ${copy.body} ${copy.next}`, c.name).not.toMatch(/[{}]/) // no blank left unfilled
    }
  })

  it('tell someone past their target date that they have not been forgotten', () => {
    const moira = all.find((c) => c.ref === 'QL-7H3K')!
    expect(ticketCopy(moira, t, NOW).body).toContain('not been forgotten')
  })

  it('tell someone who was not funded what was decided and what was suggested', () => {
    const effie = all.find((c) => c.ref === 'QL-5H9E')!
    const copy = ticketCopy(effie, t, NOW)
    expect(copy.title).toBe('Assessment done. Here is what was decided')
    expect(copy.body).toContain('moderate risk')
    expect(copy.body).toContain('critical risk only')
    expect(copy.body).toContain('lunch club')
  })
})

describe('the people who arrive from the case system', () => {
  const arrivals = incoming(NOW, t, link, 'Eclipse')
  it('are six more, none clashing with the first twelve', () => {
    const first = new Set(demoCases(NOW, t, link).map((c) => c.ref))
    expect(arrivals).toHaveLength(6)
    for (const c of arrivals) expect(first.has(c.ref)).toBe(false)
  })
  it('each get a first text saying when they asked', () => {
    for (const c of arrivals) {
      expect(c.texts).toHaveLength(c.stageAt.checked ? 2 : 1)
      expect(c.texts[c.texts.length - 1].body).toContain('has your request for a social care assessment, made on')
      expect(c.log[0].text).toBe('Came in from Eclipse on the pull. First text sent')
    }
  })
  it('never arrive from the future', () => {
    for (const c of incoming(Date.UTC(2026, 11, 9, 6, 0, 0), t, link, 'Eclipse')) {
      expect(new Date(c.receivedAt).getTime()).toBeLessThanOrEqual(Date.UTC(2026, 11, 9, 6, 0, 0))
    }
  })
})

describe('reference content', () => {
  it('has a source for every policy and every case system', () => {
    for (const key of POLICY_ORDER) expect(POLICIES[key].sources.length).toBeGreaterThan(0)
    for (const key of SYSTEM_ORDER) {
      expect(SYSTEMS[key].sources.length).toBeGreaterThan(0)
      expect(SYSTEMS[key].levels).toHaveLength(3)
    }
  })
  it('lists all twelve criteria of the service standard', () => {
    expect(SERVICE_STANDARD).toHaveLength(12)
  })
})
