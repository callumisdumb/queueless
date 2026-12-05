/**
 * The words on a person's ticket: a heading, what it means, and what happens next.
 */
import { firstName, fmtDate, fmtHours, fmtLong, fmtTime, lowerFirst } from './format'
import { BANDS, notFunded, overTarget, targetDate } from './rules'
import type { Case } from './types'
import type { T } from './wording'

export interface TicketCopy {
  title: string
  body: string
  next: string
}

export function ticketCopy(c: Case, t: T, now: number): TicketCopy {
  const phone = t('team.phone')
  const o = c.outcome
  const risk = o ? BANDS[o.risk].label.toLowerCase() : ''

  if (c.closed && notFunded(c) && o) {
    const body = [t('status.notFunded.body', { risk, funded: o.funded || 'higher risk' }), o.note, c.advice ? t('status.notFunded.advice', { advice: c.advice }) : '']
    return { title: t('status.notFunded.title'), body: body.filter(Boolean).join(' '), next: t('status.notFunded.next') }
  }
  if (c.closed) {
    return { title: t('status.closed.title'), body: c.closed.reason, next: t('status.closed.next', { phone }) }
  }

  const target = targetDate(c)
  const aim = `${overTarget(c, now) ? t('aim.late', { date: fmtDate(target) }) : t('aim.onTime', { date: fmtLong(target) })} ${t('aim.order')}`

  switch (c.stage) {
    case 'received':
      return { title: t('status.received.title'), body: t('status.received.body', { date: fmtLong(c.receivedAt) }), next: t('status.received.next') }
    case 'checked':
      return { title: t('status.checked.title'), body: aim, next: t('status.checked.next') }
    case 'assigned':
      return {
        title: t('status.assigned.title', { assessor: c.assessor || 'An assessor' }),
        body: aim,
        next: t('status.assigned.next', { assessorFirst: firstName(c.assessor) || 'They' }),
      }
    case 'booked':
      return {
        title: t('status.booked.title', { date: fmtDate(c.appointment) }),
        body: t('status.booked.body', { assessor: c.assessor || 'Your assessor', time: fmtTime(c.appointment) }),
        next: t('status.booked.next'),
      }
    case 'arranging': {
      const service = lowerFirst(c.service || 'support')
      const agreed = c.hours ? t('status.arranging.bodyHours', { service, hours: fmtHours(c.hours) }) : t('status.arranging.body', { service })
      return { title: t('status.arranging.title'), body: `${risk ? `${t('status.arranging.risk', { risk })} ` : ''}${agreed}`, next: t('status.arranging.next') }
    }
    default:
      return {
        title: t('status.started.title'),
        body: t('status.started.body', { service: lowerFirst(c.service || 'support'), date: fmtLong(c.stageAt.started) }),
        next: t('status.started.next', { phone }),
      }
  }
}
