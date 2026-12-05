import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULTS, GROUPS, LINK, WORD_KEYS, checkWording, fill, groupOf, makeT, markers } from '@/lib/wording'

describe('the wording file', () => {
  it('has something for every key', () => {
    for (const key of WORD_KEYS) expect(DEFAULTS[key].trim(), key).not.toBe('')
  })

  it('puts every key in a group on purpose, not by falling through', () => {
    for (const key of WORD_KEYS) {
      const group = GROUPS.find((g) => g.prefixes.some((p) => key.startsWith(p)))
      expect(group, `${key} has no group`).toBeDefined()
      expect(groupOf(key).id).toBe(group!.id)
    }
  })

  it('uses plain punctuation: no em dashes or en dashes', () => {
    const raw = readFileSync(new URL('../content/wording.json', import.meta.url), 'utf8')
    expect(raw).not.toMatch(/[–—]/)
  })

  it('only links to https addresses', () => {
    for (const key of WORD_KEYS) {
      if (DEFAULTS[key].includes('](')) expect([...DEFAULTS[key].matchAll(LINK)].length, key).toBeGreaterThan(0)
    }
  })

  it('keeps every text message short enough to be read on a phone', () => {
    for (const key of WORD_KEYS.filter((k) => k.startsWith('sms.'))) expect(DEFAULTS[key].length, key).toBeLessThanOrEqual(200)
  })
})

describe('filling in the blanks', () => {
  it('swaps markers for values', () => {
    expect(fill('Hello {first}. {need}.', { first: 'Moira', need: 'Help with meals' })).toBe('Hello Moira. Help with meals.')
  })
  it('leaves a marker alone when there is nothing to put in it', () => {
    expect(fill('Call {phone}')).toBe('Call {phone}')
  })
  it('lists the markers a line uses', () => {
    expect(markers('{b} then {a} then {b}')).toEqual(['a', 'b'])
  })
  it('uses an override when there is one', () => {
    const t = makeT({ 'find.button': 'Look it up' })
    expect(t('find.button')).toBe('Look it up')
    expect(t('find.label')).toBe(DEFAULTS['find.label'])
  })
})

describe('checking a change to the wording', () => {
  it('accepts a straight rewording', () => {
    expect(checkWording('find.button', 'Look up my request')).toBeNull()
  })
  it('refuses an empty line', () => {
    expect(checkWording('find.button', '   ')).toMatch(/Write something/)
    expect(checkWording('find.button', '')).toMatch(/Write something/)
  })
  it('checks every link in a line, not just the first', () => {
    const good = 'See [the guide](https://example.org/guide) and [the form](https://example.org/form).'
    expect(checkWording('help.carer', good)).toBeNull()
    expect(checkWording('help.carer', 'See [the guide](https://example.org/guide) and [the form](http://example.org/form).')).toMatch(/Write a link as/)
    expect(checkWording('help.carer', 'See [the guide](https://example.org/guide) and [this](javascript:void(0)).')).toMatch(/Write a link as/)
  })
  it('refuses a line that drops a marker the page fills in', () => {
    expect(checkWording('sms.booked', 'Queueless: you are booked in with {assessor}. {link}')).toMatch(/\{when\}/)
  })
  it('refuses a marker the page cannot fill', () => {
    expect(checkWording('find.button', 'Find {name}')).toMatch(/Take out \{name\}/)
  })
  it('refuses angle brackets and links that are not https', () => {
    expect(checkWording('help.carer', '<b>Ask</b>')).toMatch(/Leave out/)
    expect(checkWording('help.carer', 'See [this](http://example.org)')).toMatch(/https/)
    expect(checkWording('help.carer', 'See [this](https://example.org)')).toBeNull()
  })
  it('refuses a line that is far too long', () => {
    expect(checkWording('find.intro', 'x'.repeat(601))).toMatch(/under 600/)
  })
})
