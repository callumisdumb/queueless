/**
 * A person's record in the demo case system.
 *
 * This is what a council's case system holds, cut down to what the demo needs. It is the opposite of
 * what Queueless keeps: name, date of birth, phone number, address, the reason for the request, who
 * referred them, how urgent it is, the worker's name and the messages they have sent. None of it is
 * copied to Queueless except the fields the connector allows.
 */
import type { Ymd } from '../dates'
import type { Checkin, CloseReason, MessageKind, StageId, Visit } from '../types'

export type Priority = 'Urgent' | 'High' | 'Standard'
export type Reply = 'yes' | 'no' | 'unsure'

export interface CsMessage {
  id: string
  at: string
  kind: MessageKind
  text: string
  phoneBack: boolean | null
  read: boolean
}

export interface CsText {
  at: string
  to: string
  body: string
}

export interface CsEvent {
  at: string
  text: string
}

export interface CsPerson {
  id: string
  ref: string
  name: string
  dob: Ymd
  phone: string
  address: string
  need: string
  referredBy: string
  priority: Priority
  worker: string
  /** Whether the person agreed to texts. Without it they get letters, which the demo does not send. */
  textsOk: boolean
  receivedOn: Ymd
  stage: StageId
  stageOn: Partial<Record<StageId, Ymd>>
  visit: Visit | null
  checkin: (Checkin & { reply?: Reply; repliedOn?: Ymd; by?: 'online' | 'phone' }) | null
  closed: { on: Ymd; reason: CloseReason } | null
  inbox: CsMessage[]
  texts: CsText[]
  history: CsEvent[]
  updatedOn: Ymd
}
