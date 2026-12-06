/**
 * The wording follows the house style, every line the code asks for exists, and the Wording page's checks work.
 */
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from '@/components/markdown'
import { TEXT_KINDS } from '@/lib/notify'
import { styleNotes } from '@/lib/style'
import { CLOSE_REASONS, MESSAGE_KINDS, STAGES, VISIT_KINDS } from '@/lib/types'
import { DEFAULTS, GROUPS, WORD_KEYS, checkWording, groupOf, isWordKey, lines, makeT } from '@/lib/wording'

const root = path.resolve(__dirname, '..')
const PAGES = ['privacy', 'cookies', 'accessibility', 'about']
const pageText = (name: string) => fs.readFileSync(path.join(root, 'content', 'pages', `${name}.md`), 'utf8')

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : []
  })
}

describe('house style', () => {
  it('every line of wording passes', () => {
    const failing = WORD_KEYS.flatMap((key) => styleNotes(DEFAULTS[key]).map((note) => `${key}: ${note}`))
    expect(failing).toEqual([])
  })

  it('every longer page passes', () => {
    for (const name of PAGES) {
      const blocks = parse(pageText(name), { team: 'Team', org: 'Org', phone: '01632 960 418', hours: 'Monday to Friday, 9am to 5pm', email: 'a@b.example', service: 'Service', retention: 28 })
      const text = blocks
        .flatMap((b) => ('text' in b ? [b.text] : 'items' in b ? b.items : [...b.head, ...b.rows.flat()]))
        .join('\n')
      expect(styleNotes(text), name).toEqual([])
    }
  })

  it('catches the things it is meant to catch', () => {
    expect(styleNotes('You can’t do that.')).not.toEqual([])
    expect(styleNotes('Please click here.')).toHaveLength(2)
    expect(styleNotes('Open 9:00am to 5pm – call us')).toHaveLength(2)
    expect(styleNotes('Come on the 1st of May!')).toHaveLength(2)
    expect(styleNotes('This sentence is far too long because it keeps going and going with more and more words until nobody can follow what it is trying to say at all.')).toHaveLength(1)
  })
})

describe('the wording file', () => {
  it('has every line the pages build from parts', () => {
    const wanted = [
      ...STAGES.map((s) => `step.${s}`),
      ...STAGES.map((s) => `status.${s}.title`),
      ...['received', 'allocated', 'assessed'].map((s) => `status.${s}.body`),
      ...VISIT_KINDS.map((k) => `visit.${k}`),
      ...MESSAGE_KINDS.flatMap((k) => [`sent.${k}`, `done.${k}.heading`, `done.${k}.body`]),
      ...TEXT_KINDS.map((k) => `sms.${k}`),
    ]
    expect(CLOSE_REASONS).toHaveLength(6)
    for (const key of wanted) expect(isWordKey(key), key).toBe(true)
  })

  it('has every line the code asks for by name', () => {
    const asked = new Set<string>()
    for (const file of [...sourceFiles(path.join(root, 'app')), ...sourceFiles(path.join(root, 'components')), ...sourceFiles(path.join(root, 'lib'))]) {
      for (const m of fs.readFileSync(file, 'utf8').matchAll(/\bt\('([a-zA-Z][\w.-]*)'/g)) asked.add(m[1])
    }
    expect(asked.size).toBeGreaterThan(50)
    for (const key of asked) expect(isWordKey(key), key).toBe(true)
  })

  it('fills in the team details in any line', () => {
    const t = makeT({ 'team.phone': '01632 960 001' })
    expect(t('check.locked.call')).toContain('01632 960 001')
    expect(t('status.caption', { ref: 'AB12 CD34' })).toBe('Reference AB12 CD34')
  })

  it('puts every line in a group, and no group is a dumping ground', () => {
    for (const g of GROUPS) expect(WORD_KEYS.filter((k) => groupOf(k).id === g.id).length, g.id).toBeGreaterThan(0)
    expect(WORD_KEYS.filter((k) => groupOf(k).id === 'shared').length).toBeLessThan(20)
  })

  it('writes lists one item per line', () => {
    expect(lines(DEFAULTS['start.intro.list'])).toHaveLength(4)
  })
})

describe('checking a change on the Wording page', () => {
  it('accepts a good change', () => {
    expect(checkWording('status.caption', 'Your reference is {ref}')).toBeNull()
    expect(checkWording('urgent', 'Call {phone} or 999 in an emergency.')).toBeNull()
    expect(checkWording('start.intro.list', 'one\ntwo')).toBeNull()
  })

  it('keeps the markers the page fills in', () => {
    expect(checkWording('status.caption', 'Your reference')).toMatch(/Keep \{ref\}/)
    expect(checkWording('urgent', 'Call {nobody}')).toMatch(/Take out \{nobody\}/)
  })

  it('refuses empty lines, code and broken links', () => {
    expect(checkWording('urgent', '   ')).toMatch(/cannot be empty/)
    expect(checkWording('urgent', 'Call <b>999</b>')).toMatch(/< and >/)
    expect(checkWording('urgent', 'Call [us](http://example.com)')).toMatch(/Write a link/)
    expect(checkWording('urgent', 'Call [us](javascript:alert(1))')).toMatch(/Write a link/)
    expect(checkWording('urgent', 'See [contact](/contact)')).toBeNull()
    expect(checkWording('urgent', 'one\ntwo')).toMatch(/one line/)
  })
})
