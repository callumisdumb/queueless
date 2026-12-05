import { describe, expect, it } from 'vitest'
import { addNote, advance, answerStill, askToStop, closeAfterCall, keepAfterCall, markRecorded, postMessage, reopen, reportChange, savePrep, saveReview, sendCheckin, setBand, stepBack, unmarkRecorded } from '@/lib/mutations'
import { flags, outItems } from '@/lib/rules'
import type { Case } from '@/lib/types'
import { NOW, ctx, people, t } from './helpers'

const copy = (ref: string): Case => structuredClone(people()[ref])
const lastText = (c: Case) => c.texts[c.texts.length - 1].body

describe('recording the outcome of an assessment', () => {
  it('funds critical risk under North Ayrshire rules and arranges the support', () => {
    const c = copy('QL-2M9T')
    const out = advance(c, { risk: 'critical', service: 'Care at home', hours: '14' }, ctx('north'))
    expect(out).toMatchObject({ ok: true, moved: 'arranging', eligible: true })
    expect(c.stage).toBe('arranging')
    expect(c.closed).toBeNull()
    expect(c.outcome).toMatchObject({ risk: 'critical', eligible: true, policy: 'north', funded: 'critical risk only' })
    expect(c.hours).toBe(14)
    expect(lastText(c)).toContain('arranging care at home')
  })

  it('does not fund substantial risk under North Ayrshire rules, and closes with the advice given', () => {
    const c = copy('QL-2M9T')
    const out = advance(c, { risk: 'substantial', advice: 'Meals service leaflet.' }, ctx('north'))
    expect(out).toMatchObject({ ok: true, eligible: false })
    expect(c.closed?.reason).toBe('Assessed as substantial risk. Advice and other support given.')
    expect(c.advice).toBe('Meals service leaflet.')
    expect(c.outcome).toMatchObject({ eligible: false, policy: 'north' })
    expect(c.log[0].ptext).toBe(t('update.outcomeNotFunded'))
  })

  it('funds the same substantial risk under East Ayrshire rules', () => {
    const c = copy('QL-2M9T')
    const out = advance(c, { risk: 'substantial', service: 'Day support' }, ctx('east'))
    expect(out).toMatchObject({ ok: true, eligible: true })
    expect(c.outcome).toMatchObject({ eligible: true, policy: 'east', funded: 'critical or substantial risk' })
    expect(c.hours).toBe(0)
  })

  it('tells someone at moderate risk in East Ayrshire about short-term help', () => {
    const c = copy('QL-2M9T')
    advance(c, { risk: 'moderate' }, ctx('east'))
    expect(c.outcome?.note).toBe('You may be offered short-term support to stop things getting worse.')
  })

  it('will not record care at home without the hours', () => {
    const c = copy('QL-2M9T')
    expect(advance(c, { risk: 'critical', service: 'Care at home', hours: '' }, ctx('north'))).toEqual({ ok: false, error: 'hours' })
  })

  it('keeps the rule the decision was made under, whatever the setting is later', () => {
    const c = copy('QL-2M9T')
    advance(c, { risk: 'substantial', service: 'Day support' }, ctx('east'))
    expect(c.outcome?.policy).toBe('east')
    expect(c.outcome?.funded).toBe('critical or substantial risk')
  })
})

describe('moving through the steps', () => {
  it('books a visit, tells the person, and refuses a booking with no time', () => {
    const c = copy('QL-8R2W')
    expect(advance(c, { assessor: 'Morag Dewar', when: null }, ctx())).toEqual({ ok: false, error: 'when' })
    expect(c.stage).toBe('assigned')
    const out = advance(c, { assessor: 'Morag Dewar', when: '2026-12-11T14:00:00.000Z' }, ctx())
    expect(out).toMatchObject({ ok: true, moved: 'booked' })
    expect(c.assessor).toBe('Morag Dewar')
    expect(lastText(c)).toContain('Fri 11 Dec at 2:00pm with Morag Dewar')
    expect(c.log[0].pub).toBe(true)
  })

  it('ignores an assessor who is not on the team', () => {
    const c = copy('QL-7H3K')
    advance(c, { assessor: 'Someone Else' }, ctx())
    expect(c.assessor).toBe('Kirsty Balfour')
  })

  it('tells the person when a step is undone, and forgets the outcome it undid', () => {
    const c = copy('QL-3C6N')
    const out = stepBack(c, ctx())
    expect(out).toMatchObject({ ok: true, to: 'booked' })
    expect(c.outcome).toBeNull()
    expect(c.stageAt.arranging).toBeUndefined()
    expect(lastText(c)).toContain('Correction')
    expect(c.log[0].ptext).toContain('Assessment booked')
  })

  it('cannot move a closed request', () => {
    expect(advance(copy('QL-5H9E'), {}, ctx())).toEqual({ ok: false, error: 'closed' })
    expect(stepBack(copy('QL-5H9E'), ctx())).toEqual({ ok: false, error: 'closed' })
  })
})

describe('what a person can tell the team', () => {
  it('needs a tick or a line of text', () => {
    expect(reportChange(copy('QL-7H3K'), { types: [], text: '  ', by: 'person' }, ctx())).toEqual({ ok: false, error: 'empty' })
  })

  it('records a change, flags it, thanks them, and counts as an answer to a check-in', () => {
    const c = copy('QL-7H3K')
    expect(reportChange(c, { types: ['fall', 'made-up'], text: 'Fell on the stairs.', by: 'relative' }, ctx())).toEqual({ ok: true })
    expect(c.changes[0]).toMatchObject({ types: ['fall'], by: 'relative', status: 'new' })
    expect(c.checkin?.reply).toBe('changed')
    expect(flags(c, ctx().now)).toEqual(['change'])
    expect(lastText(c)).toContain('Thanks, we have your update')
  })

  it('never closes a request just because someone asked to stop', () => {
    const c = copy('QL-7H3K')
    askToStop(c, ctx())
    expect(c.closed).toBeNull()
    expect(c.stop?.status).toBe('new')
    expect(c.checkin?.reply).toBe('stop')
  })

  it('closes only after a phone call, and can be kept open instead', () => {
    const a = copy('QL-9P4G')
    expect(closeAfterCall(a, ctx())).toEqual({ ok: true })
    expect(a.closed?.reason).toBe('No longer needed, confirmed by phone.')
    expect(outItems(a, t).map((i) => i.kind)).toEqual(['Asked to cancel', 'Closed'])

    const b = copy('QL-9P4G')
    expect(keepAfterCall(b, ctx())).toEqual({ ok: true })
    expect(b.closed).toBeNull()
    expect(outItems(b, t).map((i) => i.kind)).toEqual(['Asked to cancel', 'Phone call'])

    expect(closeAfterCall(copy('QL-7H3K'), ctx())).toEqual({ ok: false, error: 'none' })
  })

  it('saves get-ready answers, keeps only known choices, and refuses an empty form', () => {
    const c = copy('QL-7H3K')
    expect(savePrep(c, { matters: '', hard: [], who: '', access: '', times: [], short: false, comms: '' }, ctx())).toEqual({ ok: false, error: 'empty' })
    expect(savePrep(c, { matters: 'Cooking for myself', hard: ['meals', 'nonsense'], who: '', access: 'window', times: ['am'], short: true, comms: '' }, ctx())).toEqual({ ok: true })
    expect(c.prep).toMatchObject({ matters: 'Cooking for myself', hard: ['meals'], access: '', times: ['am'], short: true })
    expect(c.log[0].ptext).toBe(t('update.prepSent'))
    savePrep(c, { matters: 'Cooking', hard: [], who: '', access: 'keysafe', times: [], short: false, comms: '' }, ctx())
    expect(c.log[0].ptext).toBe(t('update.prepChanged'))
  })

  it('does not take get-ready answers once the assessment is done', () => {
    expect(savePrep(copy('QL-3C6N'), { matters: 'x', hard: [], who: '', access: '', times: [], short: false, comms: '' }, ctx())).toEqual({ ok: false, error: 'closed' })
  })
})

describe('what a worker can do', () => {
  it('needs a reason to change the priority', () => {
    const c = copy('QL-5X4D')
    expect(setBand(c, 'substantial', '  ', ctx())).toEqual({ ok: false, error: 'why' })
    expect(setBand(c, 'moderate', 'same', ctx())).toEqual({ ok: false, error: 'same' })
    expect(setBand(c, 'substantial', 'Daughter back at work', ctx())).toEqual({ ok: true })
    expect(c.band).toBe('substantial')
    expect(c.log[0]).toMatchObject({ pub: false, text: 'Priority changed from Moderate to Substantial. Daughter back at work' })
  })

  it('reviews a reported change, can raise the priority, and replies to the person', () => {
    const c = copy('QL-5X4D')
    expect(saveReview(c, { band: 'critical', reply: 'We will phone tomorrow.' }, ctx())).toEqual({ ok: true })
    expect(c.band).toBe('critical')
    expect(c.changes[0]).toMatchObject({ status: 'reviewed', outcome: 'Priority Moderate to Critical' })
    expect(lastText(c)).toBe('Queueless: We will phone tomorrow.')
    expect(flags(c, ctx().now)).toEqual([])
  })

  it('posts an update the person can see, and refuses an empty one', () => {
    const c = copy('QL-7H3K')
    expect(postMessage(c, '', ctx())).toEqual({ ok: false, error: 'empty' })
    expect(postMessage(c, 'Your assessor is back on Monday.', ctx())).toEqual({ ok: true })
    expect(c.log[0].ptext).toBe('Update from the team: Your assessor is back on Monday.')
  })

  it('reopens someone who was not funded as a fresh request', () => {
    const c = copy('QL-5H9E')
    expect(reopen(c, ctx())).toEqual({ ok: true })
    expect(c.closed).toBeNull()
    expect(c.outcome).toBeNull()
    expect(c.stage).toBe('checked')
  })

  it('marks an item as recorded, and can undo it', () => {
    const c = copy('QL-5X4D')
    const id = outItems(c, t)[0].id
    expect(markRecorded(c, id, ctx())).toEqual({ ok: true })
    expect(outItems(c, t)[0].done).toBe(true)
    expect(c.log[0].text).toBe('Marked as recorded in Eclipse: change reported')
    expect(markRecorded(c, id, ctx())).toEqual({ ok: false, error: 'none' })
    expect(unmarkRecorded(c, id, ctx())).toEqual({ ok: true })
    expect(outItems(c, t)[0].done).toBe(false)
    expect(markRecorded(c, 'made-up', ctx())).toEqual({ ok: false, error: 'none' })
  })
})

describe('a form that arrives twice, or late', () => {
  it('moves a request one step, not two, when the same outcome is sent twice', () => {
    const c = copy('QL-2M9T')
    const sent = { from: 'booked', risk: 'critical', service: 'Day support' }
    expect(advance(c, sent, ctx())).toMatchObject({ ok: true, moved: 'arranging' })
    expect(advance(c, sent, ctx())).toEqual({ ok: false, error: 'moved' })
    expect(c.stage).toBe('arranging')
    expect(c.stageAt.started).toBeUndefined()
  })

  it('does not undo two steps when the step back is sent twice', () => {
    const c = copy('QL-7F2A')
    expect(stepBack(c, ctx(), 'booked')).toMatchObject({ ok: true, to: 'assigned' })
    expect(stepBack(c, ctx(), 'booked')).toEqual({ ok: false, error: 'moved' })
    expect(c.stage).toBe('assigned')
  })

  it('only marks the report the worker was reading as read', () => {
    const c = copy('QL-5X4D')
    const seen = c.changes[0].id
    reportChange(c, { types: ['health'], text: 'Worse again today.', by: 'relative' }, ctx('north', NOW + 60_000))
    const before = structuredClone(c)
    expect(saveReview(c, { id: 'not-the-one-waiting', reply: 'Thanks.' }, ctx())).toEqual({ ok: false, error: 'stale' })
    expect(c).toEqual(before)
    expect(saveReview(c, { id: seen, reply: 'Thanks for the first one.' }, ctx())).toEqual({ ok: true })
    expect(c.changes[0].status).toBe('reviewed')
    expect(c.changes[1].status).toBe('new')
  })

  it('sends one text, not two, when an update or a check-in is sent twice', () => {
    const c = copy('QL-8R2W')
    const texts = c.texts.length
    expect(postMessage(c, 'Your assessor is back on Monday.', ctx())).toEqual({ ok: true })
    expect(postMessage(c, 'Your assessor is back on Monday.', ctx('north', NOW + 2_000))).toEqual({ ok: true })
    expect(c.texts).toHaveLength(texts + 1)
    expect(postMessage(c, 'Your assessor is back on Monday.', ctx('north', NOW + 60_000))).toEqual({ ok: true })
    expect(c.texts).toHaveLength(texts + 2)

    expect(sendCheckin(c, 'Check-in text sent', ctx('north', NOW + 120_000))).toEqual({ ok: true })
    expect(sendCheckin(c, 'Check-in text sent', ctx('north', NOW + 121_000))).toEqual({ ok: true })
    expect(c.texts).toHaveLength(texts + 3)
  })

  it('keeps one note and one report when either is sent twice', () => {
    const c = copy('QL-7H3K')
    const lines = c.log.length
    addNote(c, 'Rang the GP practice.', ctx())
    addNote(c, 'Rang the GP practice.', ctx('north', NOW + 1_000))
    expect(c.log).toHaveLength(lines + 1)

    reportChange(c, { types: ['fall'], text: 'Fell on the stairs.', by: 'person' }, ctx('north', NOW + 5_000))
    reportChange(c, { types: ['fall'], text: 'Fell on the stairs.', by: 'person' }, ctx('north', NOW + 6_000))
    expect(c.changes).toHaveLength(1)
  })

  it('treats a second yes to a check-in as the same yes, and refuses an answer once the request has closed', () => {
    const c = copy('QL-7H3K')
    expect(answerStill(c, ctx())).toEqual({ ok: true })
    const lines = c.log.length
    expect(answerStill(c, ctx('north', NOW + 1_000))).toEqual({ ok: true })
    expect(c.log).toHaveLength(lines)

    const closed = copy('QL-5H9E')
    expect(answerStill(closed, ctx())).toEqual({ ok: false, error: 'none' })
  })
})
