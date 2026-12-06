import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from '@/components/markdown'
import { DEFAULT_BRAND, brandColour, contrastWithWhite } from '@/lib/sector'
import { styleNotes } from '@/lib/style'
import { DEFAULTS, PRESETS, baseWording, isWordKey, markers, makeT } from '@/lib/wording'

describe('the brand colour', () => {
  it('works out contrast the way WCAG does', () => {
    expect(contrastWithWhite('#ffffff')).toBeCloseTo(1, 5)
    expect(contrastWithWhite('#000000')).toBeCloseTo(21, 5)
    expect(contrastWithWhite(DEFAULT_BRAND)).toBeGreaterThan(7)
  })

  it('takes a dark enough colour, and ignores anything white text would be hard to read on', () => {
    expect(brandColour('#5B2A86')).toBe('#5b2a86')
    expect(brandColour('#ffcc00')).toBe(DEFAULT_BRAND)
    expect(brandColour('purple')).toBe(DEFAULT_BRAND)
    expect(brandColour('#5b2a8')).toBe(DEFAULT_BRAND)
    expect(brandColour(undefined)).toBe(DEFAULT_BRAND)
  })
})

describe('the private-provider wording', () => {
  const preset = PRESETS.private

  it('only changes lines that exist, and keeps the markers each line needs', () => {
    for (const [key, value] of Object.entries(preset)) {
      expect(isWordKey(key), key).toBe(true)
      if (!isWordKey(key)) continue
      expect(markers(value ?? ''), key).toEqual(markers(DEFAULTS[key]))
    }
  })

  it('follows the house style', () => {
    for (const [key, value] of Object.entries(preset)) expect(styleNotes(value ?? ''), key).toEqual([])
    const page = fs.readFileSync(path.resolve(__dirname, '..', 'content', 'pages', 'privacy-private.md'), 'utf8')
    const text = parse(page, { org: 'Org', service: 'Service', retention: 28 })
      .flatMap((b) => ('text' in b ? [b.text] : 'items' in b ? b.items : []))
      .join('\n')
    expect(styleNotes(text)).toEqual([])
  })

  it('sends complaints to the Care Inspectorate, not the Ombudsman', () => {
    const t = makeT({}, baseWording('private'))
    expect(t('contact.complaints.list')).toContain('Care Inspectorate')
    expect(t('contact.complaints.list')).not.toContain('Ombudsman')
    expect(makeT({}, baseWording('public'))('contact.complaints.list')).toContain('Ombudsman')
  })

  it('keeps every text message to a single text', async () => {
    const { TEXT_KINDS, textFor } = await import('@/lib/notify')
    const { textSize } = await import('@/lib/sms')
    const t = makeT({}, baseWording('private'))
    const rec = { visit: { at: '2026-09-30T09:30:00.000Z', kind: 'home' as const }, checkin: { askedOn: '2026-09-16', dueOn: '2026-09-30' } }
    for (const kind of TEXT_KINDS) expect(textSize(textFor(kind, t, rec, 'https://queueless.example/check')).parts, kind).toBe(1)
  })
})
