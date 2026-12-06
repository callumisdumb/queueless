import { describe, expect, it } from 'vitest'
import { REF_ALPHABET, checkChar, cleanRef, isValidRef, makeRef, showRef } from '@/lib/refs'

describe('reference numbers', () => {
  it('leave out the letters and numbers people mix up', () => {
    for (const ch of 'ILOU01') expect(REF_ALPHABET).not.toContain(ch)
    expect(new Set(REF_ALPHABET).size).toBe(REF_ALPHABET.length)
  })

  it('make valid references every time', () => {
    for (let i = 0; i < 2000; i++) {
      const ref = makeRef()
      expect(ref).toMatch(/^[A-HJKMNP-TV-Z2-9]{8}$/)
      expect(isValidRef(ref)).toBe(true)
    }
  })

  it('catch every single wrong character and every swap of two neighbours', () => {
    const ref = `K7MR4QX${checkChar('K7MR4QX')}`
    for (let i = 0; i < ref.length; i++) {
      for (const ch of REF_ALPHABET) {
        if (ch === ref[i]) continue
        expect(isValidRef(ref.slice(0, i) + ch + ref.slice(i + 1))).toBe(false)
      }
    }
    for (let i = 0; i < ref.length - 1; i++) {
      if (ref[i] === ref[i + 1]) continue
      const swapped = ref.slice(0, i) + ref[i + 1] + ref[i] + ref.slice(i + 2)
      expect(isValidRef(swapped)).toBe(false)
    }
  })

  it('turn away anything the wrong length or with other characters', () => {
    expect(isValidRef('')).toBe(false)
    expect(isValidRef('K7MR4QX')).toBe(false)
    expect(isValidRef('K7MR4QXAA')).toBe(false)
    expect(isValidRef('K7MR4QO0')).toBe(false)
  })

  it('tidy what people type', () => {
    expect(cleanRef(' k7mr-4qxa ')).toBe('K7MR4QXA')
    expect(cleanRef('K7MR 4QXA')).toBe('K7MR4QXA')
    expect(cleanRef(undefined)).toBe('')
    expect(cleanRef('x'.repeat(100)).length).toBe(40)
  })

  it('show in two groups of 4', () => {
    expect(showRef('K7MR4QXA')).toBe('K7MR 4QXA')
  })
})
