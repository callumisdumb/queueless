import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { demoCases } from '@/content/demo'
import { addNote, setBand } from '@/lib/mutations'
import { addCases, changeCase, closeStore, countCases, deleteSetting, getCase, getSetting, listCases, replaceCases, setSetting } from '@/lib/store'
import { NOW, ctx, link, t } from './helpers'

let dir = ''

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'queueless-'))
  process.env.QUEUELESS_DB = path.join(dir, 'test.db')
})

afterAll(() => {
  closeStore()
  rmSync(dir, { recursive: true, force: true })
})

describe('the database', () => {
  it('starts empty and takes the made-up people once', () => {
    expect(countCases()).toBe(0)
    expect(addCases(demoCases(NOW, t, link))).toHaveLength(12)
    expect(addCases(demoCases(NOW, t, link))).toHaveLength(0)
    expect(countCases()).toBe(12)
  })

  it('reads a record back exactly as it was saved', () => {
    const want = demoCases(NOW, t, link).find((c) => c.ref === 'QL-7H3K')
    expect(getCase('QL-7H3K')).toEqual(want)
    expect(getCase('QL-NOPE')).toBeNull()
    expect(listCases().map((c) => c.ref)).toContain('QL-5H9E')
  })

  it('saves a change', () => {
    const out = changeCase('QL-7H3K', (c) => addNote(c, 'Rang the GP practice.', ctx()))
    expect(out).toMatchObject({ found: true, saved: true })
    expect(getCase('QL-7H3K')?.log[0].text).toBe('Note: Rang the GP practice.')
  })

  it('does not save a change that was refused', () => {
    const before = getCase('QL-5X4D')
    const out = changeCase('QL-5X4D', (c) => {
      c.name = 'Should not be saved'
      return setBand(c, 'critical', '', ctx())
    })
    expect(out).toMatchObject({ found: true, saved: false })
    expect(getCase('QL-5X4D')).toEqual(before)
  })

  it('says so when the record is not there', () => {
    expect(changeCase('QL-NOPE', (c) => addNote(c, 'x', ctx()))).toEqual({ found: false })
  })

  it('keeps settings', () => {
    expect(getSetting('policy')).toBeNull()
    setSetting('policy', 'east')
    setSetting('policy', 'south')
    expect(getSetting('policy')).toBe('south')
    deleteSetting('policy')
    expect(getSetting('policy')).toBeNull()
  })

  it('can be reset to the starting people', () => {
    replaceCases(demoCases(NOW, t, link).slice(0, 3))
    expect(countCases()).toBe(3)
    expect(getCase('QL-7H3K')?.log[0].text).not.toContain('Rang the GP')
  })
})
