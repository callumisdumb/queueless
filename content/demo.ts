/**
 * The made-up people the demo starts with, dated backwards from the moment it is seeded,
 * plus the six who "arrive from the case system" when the link is pulled.
 * Phone numbers are from Ofcom's range for drama. Nobody here is real.
 */
import { POLICIES } from './policies'
import { DAY, fmtDate, fmtDay, fmtTime, isoToUkLocal, lowerFirst, ukLocalToIso, fmtHours } from '@/lib/format'
import { BANDS } from '@/lib/rules'
import type { Case, LogEntry, Outcome, TextMessage } from '@/lib/types'
import type { T } from '@/lib/wording'

type Seed = Partial<Case> & Pick<Case, 'ref' | 'name' | 'stageAt'> & { extraLog?: LogEntry[]; extraTexts?: TextMessage[]; noHello?: boolean }

function kit(nowMs: number, t: T, link: (ref: string) => string) {
  /** A UK clock time on the day that many days ago. A negative number is in the future. */
  const at = (ago: number, h = 10, m = 0): string => {
    const day = isoToUkLocal(nowMs - ago * DAY).slice(0, 10)
    return ukLocalToIso(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`) as string
  }
  /** Like at(), but visits never land on a weekend. */
  const visit = (ago: number, h: number, m = 0): string => {
    let ms = new Date(at(ago, h, m)).getTime()
    const weekday = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short' }).format(new Date(ms))
    if (weekday() === 'Sat') ms += (ago > 0 ? -1 : 2) * DAY
    else if (weekday() === 'Sun') ms += (ago > 0 ? -2 : 1) * DAY
    return new Date(ms).toISOString()
  }
  const L = (when: string, who: string, text: string, pub: boolean, ptext?: string): LogEntry => (ptext ? { at: when, who, text, pub, ptext } : { at: when, who, text, pub })
  const phone = t('team.phone')

  const make = (seed: Seed): Case => {
    const { extraLog = [], extraTexts = [], noHello = false, ...rest } = seed
    const c: Case = {
      age: 0, phone: '', area: '', source: '', need: '', band: 'moderate', stage: 'received', receivedAt: '', assessor: '', appointment: '',
      service: '', hours: 0, outcome: null, advice: '', checkin: null, ciPast: [], changes: [], stop: null, closed: null, prep: null,
      recorded: {}, log: [], texts: [], updatedAt: '',
      ...rest,
    }
    const s = c.stageAt
    const log: LogEntry[] = []
    const texts: TextMessage[] = []
    c.receivedAt = s.received as string
    log.push(L(c.receivedAt, 'Queueless', `Request received. Raised by: ${c.source}`, true, t('update.received')))
    if (!noHello) texts.push({ at: c.receivedAt, body: t('sms.hello', { link: link(c.ref) }) })
    if (s.checked) {
      log.push(L(s.checked, 'Staff', `Priority set to ${BANDS[c.band].label}`, false))
      log.push(L(s.checked, 'Staff', 'Request checked by the duty team', true, t('update.checked')))
      texts.push({ at: s.checked, body: t('sms.checked', { link: link(c.ref) }) })
    }
    if (s.assigned) {
      log.push(L(s.assigned, 'Staff', `${c.assessor} assigned as assessor`, true, t('update.assigned', { assessor: c.assessor })))
      texts.push({ at: s.assigned, body: t('sms.assigned', { assessor: c.assessor }) })
    }
    if (s.booked) {
      const when = `${fmtDate(c.appointment)} at ${fmtTime(c.appointment)}`
      log.push(L(s.booked, 'Staff', `Assessment booked for ${when} with ${c.assessor}`, true, t('update.booked', { when, assessor: c.assessor })))
      texts.push({ at: s.booked, body: t('sms.booked', { when, assessor: c.assessor, link: link(c.ref) }) })
    }
    if (s.arranging) {
      const risk = c.outcome ? BANDS[c.outcome.risk].label.toLowerCase() : ''
      if (c.outcome && !c.outcome.eligible) {
        log.push(L(s.arranging, 'Staff', `Assessment done. Assessed as ${risk} risk, below the funding threshold. Advice and other support given`, true, t('update.outcomeNotFunded')))
        texts.push({ at: s.arranging, body: t('sms.outcomeNotFunded', { link: link(c.ref) }) })
      } else {
        const what = lowerFirst(c.service)
        log.push(
          L(
            s.arranging,
            'Staff',
            `Assessment done${risk ? `, assessed as ${risk} risk` : ''}. Arranging ${what}${c.hours ? `, ${fmtHours(c.hours)} hours a week` : ''}`,
            true,
            c.hours ? t('update.outcomeFundedHours', { service: what, hours: fmtHours(c.hours) }) : t('update.outcomeFunded', { service: what }),
          ),
        )
        texts.push({ at: s.arranging, body: t('sms.outcomeFunded', { service: what }) })
      }
    }
    if (s.started) {
      log.push(L(s.started, 'Staff', `${c.service} started`, true, t('update.started', { service: c.service })))
      texts.push({ at: s.started, body: t('sms.started', { service: lowerFirst(c.service), phone }) })
    }
    log.push(...extraLog)
    texts.push(...extraTexts)
    log.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    texts.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
    c.log = log
    c.texts = texts
    c.updatedAt = log[0].at
    return c
  }
  return { at, visit, L, make, phone }
}

export function demoCases(nowMs: number, t: T, link: (ref: string) => string): Case[] {
  const { at, visit, L, make, phone } = kit(nowMs, t, link)
  const funded = (when: string): Outcome => ({ risk: 'critical', eligible: true, policy: 'north', funded: POLICIES.north.fundedText, note: '', at: when })
  const person = t('change.by.person')
  const checkinText = (ref: string) => t('sms.checkin', { link: link(ref) })
  return [
    make({
      ref: 'QL-7H3K', name: 'Moira Kennoway', age: 81, phone: '07700 900141', area: 'Ardbeath', source: 'GP practice', need: 'Help with washing and meals after a fall',
      band: 'substantial', stage: 'checked', stageAt: { received: at(23, 9, 12), checked: at(22, 14, 5) },
      checkin: { sentAt: at(2, 10, 0), reply: '', repliedAt: '' },
      extraLog: [L(at(2, 10, 0), 'Staff', 'Check-in text sent', false)],
      extraTexts: [{ at: at(2, 10, 0), body: checkinText('QL-7H3K') }],
    }),
    make({
      ref: 'QL-2M9T', name: 'Tam Baillie', age: 77, phone: '07700 900152', area: 'Port Lennie', source: 'Hospital ward', need: 'Support at home after a hospital stay',
      band: 'critical', stage: 'booked', stageAt: { received: at(3, 11, 40), checked: at(3, 15, 20), assigned: at(2, 9, 30), booked: at(2, 13, 10) },
      assessor: 'Kirsty Balfour', appointment: visit(-1, 10, 30),
    }),
    make({
      ref: 'QL-5X4D', name: 'Agnes Drummore', age: 88, phone: '07700 900163', area: 'Kilmorran', source: 'Daughter', need: 'Daughter is finding it hard to manage care alone',
      band: 'moderate', stage: 'checked', stageAt: { received: at(51, 10, 5), checked: at(50, 9, 45) },
      changes: [{ id: 'ch1', at: at(1, 19, 42), by: 'relative', types: ['carer', 'fall'], text: 'Mum fell in the kitchen on Sunday. I am back at work next week and cannot be there in the day.', status: 'new', reviewedAt: '', outcome: '' }],
      extraLog: [L(at(1, 19, 42), t('change.by.relative'), `Reported a change: ${t('change.type.carer')}; ${t('change.type.fall')}`, true, t('update.changeSent'))],
      extraTexts: [{ at: at(1, 19, 42), body: t('sms.changeThanks', { phone }) }],
    }),
    make({
      ref: 'QL-8R2W', name: 'Farid Rahimi', age: 69, phone: '07700 900174', area: 'Ardbeath', source: 'Self', need: 'Rails and a shower seat after a stroke',
      band: 'moderate', stage: 'assigned', stageAt: { received: at(30, 13, 0), checked: at(29, 10, 0), assigned: at(4, 11, 15) }, assessor: 'Rashid Anwar',
      prep: { at: at(3, 18, 25), matters: 'Getting a shower on my own again', hard: ['wash', 'move'], who: 'My wife Laleh', access: 'door', times: ['am'], short: true, comms: '' },
      extraLog: [L(at(3, 18, 25), person, 'Sent get-ready answers', true, t('update.prepSent'))],
    }),
    make({
      ref: 'QL-3C6N', name: 'Isobel Carrick', age: 84, phone: '07700 900185', area: 'Glenshaw', source: 'GP practice', need: 'Prompts with meals and medicines',
      band: 'substantial', stage: 'arranging',
      stageAt: { received: at(44, 9, 30), checked: at(43, 11, 0), assigned: at(20, 10, 0), booked: at(18, 15, 30), arranging: at(12, 15, 0) },
      assessor: 'Morag Dewar', appointment: visit(13, 11, 0), service: 'Care at home', hours: 10.5, outcome: funded(at(12, 15, 0)),
    }),
    make({
      ref: 'QL-9P4G', name: 'Wullie McQuarrie', age: 73, phone: '07700 900196', area: 'Port Lennie', source: 'Housing officer', need: 'Help keeping on top of the house',
      band: 'low', stage: 'checked', stageAt: { received: at(96, 14, 0), checked: at(94, 10, 30) },
      stop: { at: at(1, 8, 15), status: 'new' },
      extraLog: [L(at(1, 8, 15), person, 'Said they may not need this now', true, t('update.stopAsked'))],
    }),
    make({
      ref: 'QL-4T8B', name: 'Nadia Okafor', age: 58, phone: '07700 900207', area: 'Kilmorran', source: 'Self', need: 'Short breaks from caring for her mother',
      band: 'moderate', stage: 'received', stageAt: { received: at(1, 16, 20) },
    }),
    make({
      ref: 'QL-6J5V', name: 'Hamish Auchterlonie', age: 91, phone: '07700 900218', area: 'Glenshaw', source: 'District nurse', need: 'Care at home four times a day',
      band: 'critical', stage: 'arranging',
      stageAt: { received: at(9, 9, 0), checked: at(9, 11, 0), assigned: at(8, 9, 15), booked: at(8, 12, 0), arranging: at(5, 16, 0) },
      assessor: 'Stuart Imrie', appointment: visit(6, 14, 0), service: 'Care at home', hours: 21, outcome: funded(at(5, 16, 0)),
    }),
    make({
      ref: 'QL-2K7Y', name: 'Jean Pollock', age: 79, phone: '07700 900229', area: 'Ardbeath', source: 'Son', need: 'Help with shopping and getting out',
      band: 'low', stage: 'checked', stageAt: { received: at(40, 12, 0), checked: at(38, 9, 30) },
      checkin: { sentAt: at(12, 10, 0), reply: '', repliedAt: '' },
      extraLog: [L(at(12, 10, 0), 'Staff', 'Check-in text sent', false)],
      extraTexts: [{ at: at(12, 10, 0), body: checkinText('QL-2K7Y') }],
    }),
    make({
      ref: 'QL-8D3F', name: 'Senga Mathieson', age: 86, phone: '07700 900230', area: 'Port Lennie', source: 'GP practice', need: 'Help getting washed and dressed',
      band: 'substantial', stage: 'started',
      stageAt: { received: at(61, 10, 0), checked: at(60, 9, 0), assigned: at(41, 14, 0), booked: at(39, 10, 0), arranging: at(33, 15, 0), started: at(6, 8, 0) },
      assessor: 'Kirsty Balfour', appointment: visit(34, 10, 0), service: 'Care at home', hours: 7, outcome: funded(at(33, 15, 0)),
    }),
    make({
      ref: 'QL-7F2A', name: 'Douglas Abernethy', age: 75, phone: '07700 900241', area: 'Kilmorran', source: 'Self', need: 'Getting in and out of the bath safely',
      band: 'moderate', stage: 'booked', stageAt: { received: at(28, 15, 0), checked: at(27, 10, 0), assigned: at(6, 9, 0), booked: at(3, 11, 30) },
      assessor: 'Morag Dewar', appointment: visit(-6, 14, 0),
      prep: { at: at(2, 20, 5), matters: 'Staying in my own house', hard: ['wash'], who: '', access: 'keysafe', times: ['pm'], short: false, comms: 'I am hard of hearing, so please speak up' },
      extraLog: [L(at(2, 20, 5), person, 'Sent get-ready answers', true, t('update.prepSent'))],
    }),
    make({
      ref: 'QL-5H9E', name: 'Effie Gilmour', age: 82, phone: '07700 900252', area: 'Glenshaw', source: 'Neighbour', need: 'Help with meals',
      band: 'moderate', stage: 'arranging',
      stageAt: { received: at(70, 11, 0), checked: at(68, 10, 0), assigned: at(40, 9, 30), booked: at(36, 14, 0), arranging: at(30, 15, 0) },
      assessor: 'Rashid Anwar', appointment: visit(31, 10, 30),
      outcome: { risk: 'moderate', eligible: false, policy: 'north', funded: POLICIES.north.fundedText, note: '', at: at(30, 15, 0) },
      advice: 'The lunch club at the community centre on Tuesdays, and a benefits check with the money advice team.',
      closed: { at: at(30, 15, 0), reason: 'Assessed as moderate risk. Advice and other support given.' },
    }),
  ]
}

/** People who are "already waiting in the case system" and arrive, three at a time, when the link is pulled. */
export function incoming(nowMs: number, t: T, link: (ref: string) => string, systemName: string): Case[] {
  const { at, L, make } = kit(nowMs, t, link)
  const now = new Date(nowMs).toISOString()
  const today = (h: number, m: number) => {
    const when = at(0, h, m)
    return new Date(when).getTime() > nowMs ? new Date(nowMs - 3_600_000).toISOString() : when
  }
  const arrive = (seed: Seed) =>
    make({
      noHello: true,
      extraLog: [L(now, 'Queueless', `Came in from ${systemName} on the pull. First text sent`, false)],
      extraTexts: [{ at: now, body: t('sms.imported', { team: t('team.name'), date: fmtDay(seed.stageAt.received), link: link(seed.ref) }) }],
      ...seed,
    })
  return [
    arrive({ ref: 'QL-4N7C', name: 'Calum Rennie', age: 72, phone: '07700 900263', area: 'Port Lennie', source: 'GP practice', need: 'Help at home after a hip operation', band: 'substantial', stage: 'checked', stageAt: { received: at(35, 10, 20), checked: at(34, 9, 10) } }),
    arrive({ ref: 'QL-9B2R', name: 'Shona Petrie', age: 64, phone: '07700 900274', area: 'Glenshaw', source: 'Self', need: 'Help with meals and getting to appointments', band: 'moderate', stage: 'checked', stageAt: { received: at(48, 14, 30), checked: at(47, 11, 0) } }),
    arrive({ ref: 'QL-3W8J', name: 'Bill Strachan', age: 85, phone: '07700 900285', area: 'Ardbeath', source: 'Neighbour', need: 'Not managing the stairs or the shopping', band: 'moderate', stage: 'received', stageAt: { received: today(8, 50) } }),
    arrive({ ref: 'QL-6E5M', name: 'Elspeth Tannahill', age: 90, phone: '07700 900296', area: 'Kilmorran', source: 'Daughter', need: 'Company and help getting out', band: 'low', stage: 'checked', stageAt: { received: at(62, 10, 0), checked: at(60, 15, 0) } }),
    arrive({ ref: 'QL-2G4X', name: 'Gordon Meikle', age: 70, phone: '07700 900307', area: 'Port Lennie', source: 'Hospital ward', need: 'Equipment before coming home from hospital', band: 'moderate', stage: 'received', stageAt: { received: at(1, 15, 10) } }),
    arrive({ ref: 'QL-8V6P', name: 'Ines Duarte', age: 55, phone: '07700 900318', area: 'Ardbeath', source: 'Self', need: 'A break from caring for her husband', band: 'moderate', stage: 'checked', stageAt: { received: at(29, 9, 40), checked: at(28, 10, 15) } }),
  ]
}
