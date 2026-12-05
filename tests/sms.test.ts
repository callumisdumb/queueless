import { describe, expect, it } from 'vitest'
import { example } from '@/lib/examples'
import { textSize } from '@/lib/sms'
import { DEFAULTS, WORD_KEYS } from '@/lib/wording'
import { link, t } from './helpers'

describe('how many texts a message goes out as', () => {
  it('fits 160 ordinary characters in one text and 153 in each part after that', () => {
    expect(textSize('a'.repeat(160))).toMatchObject({ length: 160, parts: 1, odd: [] })
    expect(textSize('a'.repeat(161)).parts).toBe(2)
    expect(textSize('a'.repeat(306)).parts).toBe(2)
    expect(textSize('a'.repeat(307)).parts).toBe(3)
  })

  it('counts the symbols that take two places', () => {
    expect(textSize('€')).toMatchObject({ length: 2, parts: 1, odd: [] })
    expect(textSize(`${'a'.repeat(159)}€`)).toMatchObject({ length: 161, parts: 2 })
  })

  it('has room for far fewer characters once one falls outside the usual alphabet', () => {
    expect(textSize(`${'a'.repeat(69)}’`)).toMatchObject({ length: 70, parts: 1, odd: ['’'] })
    expect(textSize(`${'a'.repeat(70)}’`)).toMatchObject({ length: 71, parts: 2 })
    expect(textSize('Thanks \u{1F44D}')).toMatchObject({ length: 9, parts: 1, odd: ['\u{1F44D}'] })
  })

  it('treats an empty message as one text', () => {
    expect(textSize('')).toEqual({ length: 0, parts: 1, odd: [] })
  })
})

describe('the examples on the Wording screen', () => {
  it('fill every blank in every line that has one', () => {
    for (const key of WORD_KEYS) {
      const reads = example(key, t, link)
      if (/\{\w+\}/.test(DEFAULTS[key])) {
        expect(reads, key).not.toBeNull()
        expect(reads, key).not.toMatch(/[{}]/)
      } else {
        expect(reads, key).toBeNull()
      }
    }
  })

  it('show dates and times the way the real pages do', () => {
    expect(example('sms.booked', t, link)).toContain('Fri 11 Dec at 2:00pm with Kirsty Balfour')
    expect(example('aim.onTime', t, link)).toContain('Friday 11 December')
    expect(example('helpline', t, link)).toContain('Monday to Friday, 9am to 4:45pm')
    expect(example('status.arranging.bodyHours', t, link)).toContain('care at home for 14 hours a week')
  })

  it('keep every text message that ships in the ordinary alphabet, in no more than two texts', () => {
    for (const key of WORD_KEYS.filter((k) => k.startsWith('sms.'))) {
      const size = textSize(example(key, t, link) ?? DEFAULTS[key])
      expect(size.odd, key).toEqual([])
      expect(size.parts, key).toBeLessThanOrEqual(2)
    }
  })
})
