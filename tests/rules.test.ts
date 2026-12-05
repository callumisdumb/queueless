import { describe, expect, it } from 'vitest'
import { DAY } from '@/lib/format'
import { answerStill, sendCheckin } from '@/lib/mutations'
import { cleanRef, filterQueue, flags, flowRows, needsCheckin, normalise, outItems, overTarget, shortOk, sysId, waitingDays } from '@/lib/rules'
import { NOW, ctx, people, t } from './helpers'

describe('references', () => {
  it('tidies what people type', () => {
    expect(cleanRef(' ql-7h3k ')).toBe('QL-7H3K')
    expect(cleanRef('7h3k')).toBe('QL-7H3K')
    expect(cleanRef('QL 7H3K')).toBe('QL-7H3K')
  })
  it('refuses anything that is not a reference', () => {
    expect(cleanRef('zzz')).toBe('')
    expect(cleanRef('../../etc/passwd')).toBe('')
    expect(cleanRef(null)).toBe('')
  })
})

describe('who needs a look', () => {
  const p = people()
  it('flags a reported change, a request to stop and a check-in nobody answered', () => {
    expect(flags(p['QL-5X4D'], NOW)).toEqual(['change'])
    expect(flags(p['QL-9P4G'], NOW)).toEqual(['stop'])
    expect(flags(p['QL-2K7Y'], NOW)).toEqual(['silent'])
  })
  it('does not flag a check-in sent two days ago', () => {
    expect(flags(p['QL-7H3K'], NOW)).toEqual([])
  })
  it('counts waiting in days and knows who is past target', () => {
    expect(waitingDays(p['QL-7H3K'], NOW)).toBe(23)
    expect(overTarget(p['QL-7H3K'], NOW)).toBe(true)
    expect(overTarget(p['QL-8R2W'], NOW)).toBe(false)
  })
  it('stops the clock for someone whose support has started', () => {
    expect(waitingDays(p['QL-8D3F'], NOW)).toBe(55)
    expect(waitingDays(p['QL-8D3F'], NOW + 30 * DAY)).toBe(55)
  })
})

describe('who is due a check-in', () => {
  const p = people()
  it('picks someone who has waited four weeks with no check-in', () => {
    expect(needsCheckin(p['QL-8R2W'], NOW)).toBe(true)
  })
  it('leaves alone anyone with something already open', () => {
    expect(needsCheckin(p['QL-5X4D'], NOW)).toBe(false) // reported a change yesterday
    expect(needsCheckin(p['QL-9P4G'], NOW)).toBe(false) // asked to stop
    expect(needsCheckin(p['QL-2K7Y'], NOW)).toBe(false) // check-in already out
  })
  it('leaves alone people who are booked, new, or finished', () => {
    expect(needsCheckin(p['QL-7F2A'], NOW)).toBe(false)
    expect(needsCheckin(p['QL-4T8B'], NOW)).toBe(false)
    expect(needsCheckin(p['QL-5H9E'], NOW)).toBe(false)
  })
  it('comes round again four weeks after an answer', () => {
    const c = structuredClone(p['QL-8R2W'])
    sendCheckin(c, 'test', ctx())
    expect(needsCheckin(c, NOW)).toBe(false)
    answerStill(c, ctx())
    expect(needsCheckin(c, NOW + 27 * DAY)).toBe(false)
    expect(needsCheckin(c, NOW + 28 * DAY)).toBe(true)
  })
})

describe('what is owed to the case system', () => {
  const p = people()
  it('lists what each person has told Queueless', () => {
    expect(outItems(p['QL-5X4D'], t).map((i) => i.kind)).toEqual(['Change reported'])
    expect(outItems(p['QL-9P4G'], t).map((i) => i.kind)).toEqual(['Asked to cancel'])
    expect(outItems(p['QL-8R2W'], t).map((i) => i.kind)).toEqual(['Get-ready answers'])
    expect(outItems(p['QL-4T8B'], t)).toEqual([])
  })
  it('keeps the person\'s own words and punctuation', () => {
    expect(outItems(p['QL-5X4D'], t)[0].text).toContain('"Mum fell in the kitchen on Sunday. I am back at work next week and cannot be there in the day."')
    expect(outItems(p['QL-5X4D'], t)[0].text).toMatch(/^A relative or carer said: /)
  })
  it('never loses an answer nobody has recorded, even when a new check-in goes out', () => {
    const c = structuredClone(p['QL-7H3K'])
    answerStill(c, ctx())
    expect(outItems(c, t).map((i) => i.kind)).toEqual(['Check-in answer'])
    sendCheckin(c, 'again', ctx('north', NOW + 30 * DAY))
    expect(outItems(c, t).map((i) => i.kind)).toEqual(['Check-in answer'])
  })
  it('gives the same made-up case system ID every time', () => {
    expect(sysId({ ref: 'QL-8R2W' })).toBe(sysId({ ref: 'QL-8R2W' }))
    expect(sysId({ ref: 'QL-8R2W' })).toMatch(/^\d{6}$/)
    expect(sysId({ ref: 'QL-8R2W' })).not.toBe(sysId({ ref: 'QL-7F2A' }))
  })
})

describe('the queue', () => {
  const all = Object.values(people())
  it('puts anything needing a look first, then the most urgent', () => {
    const order = filterQueue(all, 'all', '', NOW).map((c) => c.ref)
    expect(order.slice(0, 3).sort()).toEqual(['QL-2K7Y', 'QL-5X4D', 'QL-9P4G'])
    expect(order[3]).toBe('QL-6J5V') // critical, waiting longest
    expect(order.slice(-2).sort()).toEqual(['QL-5H9E', 'QL-8D3F']) // finished go last
  })
  it('filters and searches', () => {
    expect(filterQueue(all, 'look', '', NOW)).toHaveLength(3)
    expect(filterQueue(all, 'todo', '', NOW)).toHaveLength(8)
    expect(filterQueue(all, 'support', '', NOW)).toHaveLength(2)
    expect(filterQueue(all, 'done', '', NOW)).toHaveLength(2)
    expect(filterQueue(all, 'short', '', NOW).map((c) => c.ref)).toEqual(['QL-8R2W'])
    expect(filterQueue(all, 'all', 'glenshaw', NOW)).toHaveLength(3)
    expect(filterQueue(all, 'all', 'ql-2m9t', NOW).map((c) => c.name)).toEqual(['Tam Baillie'])
  })
  it('knows who can come at short notice', () => {
    expect(all.filter(shortOk).map((c) => c.ref)).toEqual(['QL-8R2W'])
  })
  it('shows where the waiting is', () => {
    const rows = flowRows(all, NOW)
    expect(rows.map((r) => r.people)).toEqual([1, 4, 1, 2, 2])
    const checked = rows.find((r) => r.id === 'checked')!
    expect(checked.typical).toBe(44) // middle of 22, 38, 50 and 94 days
    expect(checked.longest).toBe(94)
  })
})

describe('reading a record back', () => {
  it('fills in anything missing so an old record cannot break a page', () => {
    const c = normalise({ name: 'Old Record', band: 'urgent', stage: 'nowhere' }, 'QL-0LD1')!
    expect(c.band).toBe('moderate')
    expect(c.stage).toBe('received')
    expect(c.changes).toEqual([])
    expect(c.recorded).toEqual({})
    expect(c.prep).toBeNull()
  })
  it('refuses something that is not a record', () => {
    expect(normalise(null)).toBeNull()
    expect(normalise('text')).toBeNull()
    expect(normalise({ name: 'No reference' })).toBeNull()
  })
})
