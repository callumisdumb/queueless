/**
 * The demo case system's side of the connector.
 *
 * A real council would ask its case system supplier for the same three things: a read-only status view for a
 * reference, a way to put a message into the person's record, and a way to send a text to the number on the
 * record. This file shows the smallest version of each. The status view is the whole contract: if a field is
 * not in toCaseStatus, Queueless cannot see it.
 */
import 'server-only'
import type { CaseSystem } from '../connector'
import { ukDate } from '../dates'
import type { CaseStatus, MessageKind } from '../types'
import { changePerson, getPersonByRef, listPeople } from './store'
import type { CsPerson, Reply } from './types'

export function toCaseStatus(p: CsPerson): CaseStatus {
  return {
    ref: p.ref,
    dob: p.dob,
    receivedOn: p.receivedOn,
    stage: p.stage,
    stageOn: p.stageOn,
    visit: p.visit,
    /* Only a question still waiting for an answer is shown. The answer itself stays in the case system. */
    checkin: p.checkin && !p.checkin.reply ? { askedOn: p.checkin.askedOn, dueOn: p.checkin.dueOn } : null,
    closed: p.closed,
    updatedOn: p.updatedOn,
  }
}

const REPLIES: Partial<Record<MessageKind, Reply>> = { 'checkin-yes': 'yes', 'checkin-no': 'no', 'checkin-unsure': 'unsure' }

export const MESSAGE_TITLES: Record<MessageKind, string> = {
  'checkin-yes': 'Still needs an assessment',
  'checkin-no': 'No longer needs an assessment',
  'checkin-unsure': 'Not sure if they still need an assessment',
  changed: 'Something has changed',
  'not-needed': 'Asked to close the request',
}

export const demoAdapter: CaseSystem = {
  name: 'the demo case system',

  status(ref) {
    const p = getPersonByRef(ref)
    return p ? toCaseStatus(p) : null
  },

  refs() {
    return listPeople().map((p) => p.ref)
  },

  deliver(msg) {
    const done = changePerson({ ref: msg.ref }, (p) => {
      /* Delivering the same message twice changes nothing. */
      if (p.inbox.some((m) => m.id === msg.id)) return true
      p.inbox.unshift({ id: msg.id, at: msg.at, kind: msg.kind, text: msg.text, phoneBack: msg.phoneBack, read: false })
      const reply = REPLIES[msg.kind]
      if (reply && p.checkin && !p.checkin.reply) {
        p.checkin.reply = reply
        p.checkin.repliedOn = ukDate(Date.parse(msg.at))
        p.checkin.by = 'online'
        p.updatedOn = ukDate(Date.parse(msg.at))
      }
      p.history.unshift({ at: msg.at, text: `Message from Queueless: ${MESSAGE_TITLES[msg.kind].toLowerCase()}` })
      return true
    })
    return done === true
  },

  sendText(ref, body, at) {
    const sent = changePerson({ ref }, (p) => {
      if (!p.textsOk || !p.phone) return false
      p.texts.unshift({ at, to: p.phone, body })
      p.history.unshift({ at, text: 'Text message sent' })
      return true
    })
    return sent === true
  },
}
