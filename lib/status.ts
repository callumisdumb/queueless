/**
 * What the request page says, worked out from a status record. Kept apart from the page so it can be tested
 * without a browser, and so it is easy to see that the page can only say what the record holds.
 */
import { clockTime, dayDate, daysFrom, longDate, waited, type Ymd } from './dates'
import { showRef } from './refs'
import { removalDate } from './retention'
import { type CloseReason, STAGES, type StatusRecord } from './types'
import type { T, WordKey } from './wording'

export interface StatusView {
  caption: string
  title: string
  next: string[]
  rows: { key: string; value: string }[]
  steps: { name: string; state: 'done' | 'next' | 'todo'; when: string; hidden: string }[] | null
  checkin: string | null
  removal: string | null
  sent: { when: string; what: string }[]
  closed: boolean
}

const CLOSED_KEYS: Record<CloseReason, WordKey> = {
  assessed: 'status.closed.assessed',
  'not-needed': 'status.closed.notNeeded',
  'no-reply': 'status.closed.noReply',
  'other-help': 'status.closed.otherHelp',
  moved: 'status.closed.moved',
  other: 'status.closed.other',
}

export function statusView(rec: StatusRecord, t: T, today: Ymd): StatusView {
  const rows: StatusView['rows'] = [{ key: t('status.row.received'), value: longDate(rec.receivedOn) }]
  const visitWords = rec.visit ? { date: dayDate(rec.visit.at), time: clockTime(rec.visit.at), how: t(`visit.${rec.visit.kind}`) } : null
  let title: string
  let next: string[]

  if (rec.closed) {
    title = t('status.closed.title')
    next = [t(CLOSED_KEYS[rec.closed.reason]), t('status.closed.again')]
    rows.push({ key: t('status.row.closed'), value: longDate(rec.closed.on) })
  } else {
    rows.push({ key: t('status.row.waited'), value: waited(daysFrom(rec.receivedOn, today)) })
    if (visitWords) rows.push({ key: t('status.row.visit'), value: t('status.visit.value', visitWords) })
    title = t(`status.${rec.stage}.title`)
    switch (rec.stage) {
      case 'waiting':
        next = [t('status.waiting.body'), t('status.waiting.typical')]
        break
      case 'booked':
        next = visitWords ? [t('status.booked.body', visitWords), t('status.booked.someone'), t('status.booked.change')] : [t('status.booked.change')]
        break
      default:
        next = [t(`status.${rec.stage}.body`)]
    }
  }
  rows.push({ key: t('status.row.updated'), value: longDate(rec.updatedOn) })

  let seenNext = false
  const steps = rec.closed
    ? null
    : STAGES.map((stage) => {
        const on = rec.stageOn[stage]
        const done = !!on && STAGES.indexOf(stage) <= STAGES.indexOf(rec.stage)
        const state: 'done' | 'next' | 'todo' = done ? 'done' : seenNext ? 'todo' : 'next'
        if (state === 'next') seenNext = true
        return { name: t(`step.${stage}`), state, when: done ? longDate(on!) : t(state === 'next' ? 'step.next' : 'step.todo'), hidden: done ? t('step.done') : '' }
      })

  return {
    caption: t('status.caption', { ref: showRef(rec.ref) }),
    title,
    next,
    rows,
    steps,
    checkin: rec.checkin && !rec.closed ? t('status.checkin.body', { date: longDate(rec.checkin.dueOn) }) : null,
    removal: rec.closed ? t('status.closed.removed', { date: longDate(removalDate(rec.closed.on)) }) : null,
    sent: rec.sent.map((n) => ({ when: longDate(n.at), what: t(`sent.${n.kind}`) })),
    closed: !!rec.closed,
  }
}
