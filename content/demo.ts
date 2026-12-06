/**
 * The made-up people in the demo case system. None of them is real.
 *
 * Phone numbers are from the 07700 900 range that Ofcom keeps for drama, so they cannot ring anyone.
 * The places are invented. Dates are worked out from the day the demo starts, so the waits always look current.
 */
import { addDays, ukLocalToIso, type Ymd } from '@/lib/dates'
import type { CsMessage, CsPerson, Priority } from '@/lib/case-system/types'
import { textFor } from '@/lib/notify'
import { checkChar } from '@/lib/refs'
import type { CloseReason, StageId, VisitKind } from '@/lib/types'
import type { T } from '@/lib/wording'

interface Seed {
  stem: string
  name: string
  dob: Ymd
  phone: string
  address: string
  need: string
  referredBy: string
  priority: Priority
  worker?: string
  textsOk?: boolean
  stage: StageId
  /** Days ago each stage was reached. */
  ago: Partial<Record<StageId, number>>
  visit?: { inDays: number; time: string; kind: VisitKind }
  checkin?: { askedAgo: number; dueIn: number; reply?: 'yes' | 'no' | 'unsure'; repliedAgo?: number }
  closed?: { ago: number; reason: CloseReason }
  inbox?: { ago: number; kind: CsMessage['kind']; text: string; phoneBack: boolean | null }[]
}

export const SEEDS: Seed[] = [
  {
    stem: 'K7MR4QX',
    name: 'Margaret Lennox',
    dob: '1948-03-14',
    phone: '07700 900 412',
    address: '14 Burnside Road, Marrowfield',
    need: 'Finding it hard to wash and dress since a fall in September. Daughter helps most days but works full time.',
    referredBy: 'GP practice',
    priority: 'Standard',
    stage: 'waiting',
    ago: { received: 38, waiting: 34 },
    checkin: { askedAgo: 2, dueIn: 12 },
  },
  {
    stem: 'HB2T9WN',
    name: 'James Cairns',
    dob: '1956-11-02',
    phone: '07700 900 187',
    address: 'Flat 3, 22 Station Street, Glenbrae',
    need: 'Struggling to manage at home after a stroke. Wants help to stay independent.',
    referredBy: 'Self-referral by phone',
    priority: 'High',
    worker: 'Aileen Moffat',
    stage: 'booked',
    ago: { received: 70, waiting: 66, allocated: 20, booked: 6 },
    visit: { inDays: 4, time: '14:00', kind: 'home' },
  },
  {
    stem: 'PX4D7GK',
    name: 'Fatima Rahman',
    dob: '1972-07-21',
    phone: '07700 900 655',
    address: '8 Mill Lane, Auchenford',
    need: 'Needs help with meals and medicines after leaving hospital.',
    referredBy: 'Hospital discharge team',
    priority: 'High',
    stage: 'received',
    ago: { received: 2 },
  },
  {
    stem: 'W3NC8RJ',
    name: 'Robert McPhail',
    dob: '1939-01-30',
    phone: '07700 900 931',
    address: '41 Kirk Brae, Netherlea',
    need: 'Wife is his main carer and is finding it hard to cope.',
    referredBy: 'Carers centre',
    priority: 'Standard',
    worker: 'Sanjay Patel',
    stage: 'allocated',
    ago: { received: 61, waiting: 57, allocated: 3 },
  },
  {
    stem: 'TQ6V2MY',
    name: 'Elaine Brodie',
    dob: '1964-05-09',
    phone: '07700 900 274',
    address: '6 Rowan Court, Marrowfield',
    need: 'Multiple sclerosis. Asking about help with getting out and about.',
    referredBy: 'Community nurse',
    priority: 'Standard',
    worker: 'Gordon Reid',
    stage: 'assessed',
    ago: { received: 90, waiting: 86, allocated: 30, booked: 21, assessed: 5 },
  },
  {
    stem: 'CZ9F3HS',
    name: 'Thomas Gray',
    dob: '1951-09-17',
    phone: '07700 900 508',
    address: '19 Shore Road, Glenbrae',
    need: 'Asked about a community alarm and help around the house.',
    referredBy: 'Neighbour, with his agreement',
    priority: 'Standard',
    stage: 'waiting',
    ago: { received: 47, waiting: 44 },
    closed: { ago: 6, reason: 'not-needed' },
    inbox: [{ ago: 7, kind: 'not-needed', text: 'My son has moved back home and is helping me now.', phoneBack: null }],
  },
  {
    stem: 'R8JK5DW',
    name: 'Agnes Murray',
    dob: '1944-12-03',
    phone: '07700 900 349',
    address: '2 Hillview Cottages, Auchenford',
    need: 'Memory problems. Family worried about her living alone.',
    referredBy: 'Daughter, with her agreement',
    priority: 'Standard',
    textsOk: false,
    stage: 'waiting',
    ago: { received: 64, waiting: 60 },
  },
  {
    stem: 'E5YB4NQ',
    name: 'David Kerr',
    dob: '1960-02-25',
    phone: '07700 900 716',
    address: '57 Glebe Street, Netherlea',
    need: 'Heart condition. Gets breathless on the stairs and with housework.',
    referredBy: 'GP practice',
    priority: 'Standard',
    stage: 'waiting',
    ago: { received: 52, waiting: 49 },
    checkin: { askedAgo: 9, dueIn: 5, reply: 'unsure', repliedAgo: 1 },
    inbox: [
      { ago: 1, kind: 'checkin-unsure', text: '', phoneBack: null },
      { ago: 1, kind: 'changed', text: 'My wife has gone into hospital so I am on my own at home now.', phoneBack: true },
    ],
  },
]

export const WORKERS = ['Aileen Moffat', 'Sanjay Patel', 'Gordon Reid', 'Morag Campbell', 'Kofi Mensah']

export const refOf = (stem: string) => `${stem}${checkChar(stem)}`

/** Builds the demo people as they are on a given day, including the texts they would have been sent so far. */
export function demoPeople(today: Ymd, t: T, link: string): CsPerson[] {
  return SEEDS.map((s, i) => {
    const on = (ago: number) => addDays(today, -ago)
    const at = (ago: number, time = '10:15') => ukLocalToIso(`${on(ago)}T${time}`) ?? `${on(ago)}T10:15:00.000Z`
    const stageOn: CsPerson['stageOn'] = {}
    for (const [stage, ago] of Object.entries(s.ago)) stageOn[stage as StageId] = on(ago)
    const visit = s.visit ? { at: ukLocalToIso(`${addDays(today, s.visit.inDays)}T${s.visit.time}`) ?? '', kind: s.visit.kind } : null
    const checkin = s.checkin
      ? {
          askedOn: on(s.checkin.askedAgo),
          dueOn: addDays(today, s.checkin.dueIn),
          ...(s.checkin.reply ? { reply: s.checkin.reply, repliedOn: on(s.checkin.repliedAgo ?? 0), by: 'online' as const } : {}),
        }
      : null
    const closed = s.closed ? { on: on(s.closed.ago), reason: s.closed.reason } : null
    const person: CsPerson = {
      id: `SM${String(104_211 + i * 37)}`,
      ref: refOf(s.stem),
      name: s.name,
      dob: s.dob,
      phone: s.phone,
      address: s.address,
      need: s.need,
      referredBy: s.referredBy,
      priority: s.priority,
      worker: s.worker ?? '',
      textsOk: s.textsOk ?? true,
      receivedOn: on(s.ago.received ?? 0),
      stage: s.stage,
      stageOn,
      visit,
      checkin,
      closed,
      inbox: (s.inbox ?? []).map((m, j) => ({ id: `seed-${i}-${j}`, at: at(m.ago, j ? '18:40' : '18:32'), kind: m.kind, text: m.text, phoneBack: m.phoneBack, read: false })),
      texts: [],
      history: [],
      updatedOn: closed?.on ?? checkin?.repliedOn ?? checkin?.askedOn ?? on(Math.min(...Object.values(s.ago))),
    }

    /* The texts and history this person would have by now, newest first. */
    const events: { at: string; text: string; sms?: Parameters<typeof textFor>[0] }[] = [{ at: at(s.ago.received ?? 0, '09:05'), text: 'Request received', sms: 'received' }]
    if (s.ago.waiting !== undefined) events.push({ at: at(s.ago.waiting, '11:20'), text: 'Request checked and added to the waiting list' })
    if (s.ago.allocated !== undefined) events.push({ at: at(s.ago.allocated, '09:40'), text: `Assigned to ${person.worker}`, sms: 'allocated' })
    if (s.ago.booked !== undefined) events.push({ at: at(s.ago.booked, '14:10'), text: 'Assessment booked', sms: s.visit ? 'booked' : undefined })
    if (s.ago.assessed !== undefined) events.push({ at: at(s.ago.assessed, '15:30'), text: 'Assessment done' })
    if (s.checkin) events.push({ at: at(s.checkin.askedAgo, '10:00'), text: 'Asked if they still need an assessment', sms: 'checkin' })
    if (s.closed) events.push({ at: at(s.closed.ago, '16:05'), text: 'Request closed', sms: 'closed' })
    events.sort((a, b) => b.at.localeCompare(a.at))
    for (const e of events) {
      person.history.push({ at: e.at, text: e.text })
      if (e.sms && person.textsOk) person.texts.push({ at: e.at, to: person.phone, body: textFor(e.sms, t, person, link) })
    }
    for (const m of person.inbox) person.history.unshift({ at: m.at, text: 'Message from Queueless' })
    person.history.sort((a, b) => b.at.localeCompare(a.at))
    return person
  })
}

/* Made-up details for a new referral, so the demo can show a request from the very start. */
export const NEW_PEOPLE = {
  first: ['Isla', 'Callum', 'Morag', 'Hamish', 'Priya', 'Euan', 'Catriona', 'Ali', 'Sheena', 'Duncan'],
  last: ['Fraser', 'Lindsay', 'Ahmed', 'Paterson', 'Wallace', 'Ross', 'Nicol', 'Baird', 'Kaur', 'Logan'],
  streets: ['Church Street', 'Loch Road', 'Ash Grove', 'Harbour View', 'Main Street', 'Burn Terrace'],
  towns: ['Marrowfield', 'Glenbrae', 'Auchenford', 'Netherlea'],
  needs: [
    'Finding it hard to get in and out of the bath.',
    'Needs help with shopping and meals.',
    'Carer is unwell and cannot help at the moment.',
    'Has had several falls at home.',
  ],
  referrers: ['GP practice', 'Self-referral online', 'Family member, with their agreement', 'Housing officer'],
}
