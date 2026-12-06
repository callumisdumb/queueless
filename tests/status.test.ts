import { describe, expect, it } from 'vitest'
import { statusView } from '@/lib/status'
import type { StatusRecord } from '@/lib/types'
import { TODAY, t } from './helpers'

const base: StatusRecord = {
  ref: 'K7MR4QXA',
  dobCheck: 'x',
  receivedOn: '2026-10-28',
  stage: 'waiting',
  stageOn: { received: '2026-10-28', waiting: '2026-11-01' },
  visit: null,
  checkin: null,
  closed: null,
  updatedOn: '2026-11-01',
  sent: [],
}

describe('the request page', () => {
  it('shows the stage, the wait and the progress', () => {
    const view = statusView(base, t, TODAY)
    expect(view.caption).toBe('Reference K7MR 4QXA')
    expect(view.title).toBe(t('status.waiting.title'))
    expect(view.rows).toEqual([
      { key: 'Request received', value: '28 October 2026' },
      { key: 'Time waited so far', value: '6 weeks' },
      { key: 'Last updated', value: '1 November 2026' },
    ])
    expect(view.steps?.map((s) => s.state)).toEqual(['done', 'done', 'next', 'todo', 'todo'])
    expect(view.steps?.[1]).toMatchObject({ when: '1 November 2026', hidden: 'Done on' })
    expect(view.next).toEqual([t('status.waiting.body'), t('status.waiting.typical')])
    expect(view.checkin).toBeNull()
  })

  it('shows the visit once it is booked', () => {
    const view = statusView({ ...base, stage: 'booked', stageOn: { ...base.stageOn, allocated: '2026-11-20', booked: '2026-12-01' }, visit: { at: '2026-12-10T14:00:00.000Z', kind: 'video' } }, t, TODAY)
    expect(view.rows).toContainEqual({ key: 'Assessment', value: 'Thursday 10 December 2026 at 2pm, by video call' })
    expect(view.next[0]).toBe('A worker will do your assessment by video call on Thursday 10 December 2026 at 2pm.')
  })

  it('asks the check-in question while one is open', () => {
    expect(statusView({ ...base, checkin: { askedOn: '2026-12-03', dueOn: '2026-12-17' } }, t, TODAY).checkin).toContain('Answer by 17 December 2026.')
  })

  it('says why a request closed and when the page goes', () => {
    const view = statusView({ ...base, closed: { on: '2026-12-01', reason: 'not-needed' } }, t, TODAY)
    expect(view.title).toBe('Your request is closed')
    expect(view.next[0]).toBe(t('status.closed.notNeeded'))
    expect(view.removal).toBe('This page will be removed on 29 December 2026.')
    expect(view.steps).toBeNull()
    expect(view.rows.map((r) => r.key)).not.toContain('Time waited so far')
  })

  it('lists messages by kind and date only', () => {
    const view = statusView({ ...base, sent: [{ kind: 'changed', at: '2026-12-05T18:00:00.000Z' }] }, t, TODAY)
    expect(view.sent).toEqual([{ when: '5 December 2026', what: t('sent.changed') }])
  })
})
