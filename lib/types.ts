/**
 * The shapes of the data.
 *
 * Queueless keeps one small record per request: a StatusRecord. It has no name, address, phone number,
 * date of birth, reason for the request, referrer, priority, decision or notes. Those stay in the council's
 * case system. The connector copies only the fields below, and a test checks it never copies anything else.
 */
import type { Ymd } from './dates'

/** Where a request has got to. The order matters: each one comes after the one before. */
export const STAGES = ['received', 'waiting', 'allocated', 'booked', 'assessed'] as const
export type StageId = (typeof STAGES)[number]

export const VISIT_KINDS = ['home', 'phone', 'video'] as const
export type VisitKind = (typeof VISIT_KINDS)[number]

/** Why a request was closed, as a category. The case system holds the detail; Queueless only needs the category. */
export const CLOSE_REASONS = ['assessed', 'not-needed', 'no-reply', 'other-help', 'moved', 'other'] as const
export type CloseReason = (typeof CLOSE_REASONS)[number]

/** The kinds of message a person can send through Queueless. */
export const MESSAGE_KINDS = ['checkin-yes', 'checkin-no', 'checkin-unsure', 'changed', 'not-needed'] as const
export type MessageKind = (typeof MESSAGE_KINDS)[number]

/** The longest message a person can send through Queueless. */
export const MAX_MESSAGE = 500

export const isStage = (v: unknown): v is StageId => STAGES.includes(v as StageId)
export const isVisitKind = (v: unknown): v is VisitKind => VISIT_KINDS.includes(v as VisitKind)
export const isCloseReason = (v: unknown): v is CloseReason => CLOSE_REASONS.includes(v as CloseReason)
export const isMessageKind = (v: unknown): v is MessageKind => MESSAGE_KINDS.includes(v as MessageKind)

export interface Visit {
  /** The start of the visit, as an ISO timestamp. */
  at: string
  kind: VisitKind
}

/** A question the team has asked: does the person still need an assessment? Only an open one is copied. */
export interface Checkin {
  askedOn: Ymd
  dueOn: Ymd
}

/** Everything Queueless knows about one request. */
export interface StatusRecord {
  ref: string
  /** A keyed hash of the reference and date of birth, so a date of birth can be checked without being stored. */
  dobCheck: string
  receivedOn: Ymd
  stage: StageId
  /** The day each stage was reached. */
  stageOn: Partial<Record<StageId, Ymd>>
  visit: Visit | null
  checkin: Checkin | null
  closed: { on: Ymd; reason: CloseReason } | null
  /** The day the case system last changed the request. */
  updatedOn: Ymd
  /** Messages the person sent through Queueless: only what kind and when. The words went to the case system and are not kept. */
  sent: SentNote[]
}

export interface SentNote {
  kind: MessageKind
  at: string
  /** A keyed hash of the words, kept for 2 minutes so a form sent twice is only passed on once. */
  digest?: string
}

/** A message on its way to the case system. It is deleted as soon as the case system has it. */
export interface Outgoing {
  id: string
  ref: string
  kind: MessageKind
  /** What the person wrote, if anything. */
  text: string
  /** For a change: whether they want a phone call about it. */
  phoneBack: boolean | null
  at: string
}

/**
 * What the case system exposes about a request, for the connector to read.
 * This is the read model a council would ask its supplier to provide. It includes the date of birth only
 * so the connector can make the keyed hash. The date of birth itself is never stored by Queueless.
 */
export interface CaseStatus {
  ref: string
  dob: Ymd
  receivedOn: Ymd
  stage: StageId
  stageOn: Partial<Record<StageId, Ymd>>
  visit: Visit | null
  checkin: Checkin | null
  closed: { on: Ymd; reason: CloseReason } | null
  updatedOn: Ymd
}
