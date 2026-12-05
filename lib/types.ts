export type Band = 'critical' | 'substantial' | 'moderate' | 'low'
export type StageId = 'received' | 'checked' | 'assigned' | 'booked' | 'arranging' | 'started'
export type PolicyKey = 'north' | 'east' | 'south'
export type SystemKey = 'eclipse' | 'carefirst' | 'liquidlogic'
export type ChangeType = 'fall' | 'health' | 'carer' | 'coping' | 'appointment' | 'contact' | 'better' | 'other'
export type ByKey = 'person' | 'relative' | 'other'
export type HardKey = 'wash' | 'meals' | 'meds' | 'move' | 'out' | 'house' | 'alone' | 'caring'
export type AccessKey = '' | 'door' | 'someone' | 'keysafe' | 'phone'
export type TimeKey = 'am' | 'pm'
export type CheckinReply = '' | 'still' | 'changed' | 'stop' | 'phoned'

export interface LogEntry {
  at: string
  who: string
  /** What staff see in the history. */
  text: string
  /** True when the person can see this entry. */
  pub: boolean
  /** What the person sees, when it should read differently from the staff line. */
  ptext?: string
}

export interface TextMessage {
  at: string
  body: string
}

export interface Change {
  id: string
  at: string
  by: ByKey
  types: ChangeType[]
  text: string
  status: 'new' | 'reviewed'
  reviewedAt: string
  outcome: string
}

export interface Checkin {
  sentAt: string
  reply: CheckinReply
  repliedAt: string
}

export interface Outcome {
  risk: Band
  eligible: boolean
  policy: PolicyKey
  /** The funding rule as it was worded on the day, kept with the decision. */
  funded: string
  note: string
  at: string
}

export interface Prep {
  at: string
  matters: string
  hard: HardKey[]
  who: string
  access: AccessKey
  times: TimeKey[]
  short: boolean
  comms: string
}

export interface StopRequest {
  at: string
  status: 'new' | 'kept' | 'closed'
  doneAt?: string
}

export interface Case {
  ref: string
  name: string
  age: number
  phone: string
  area: string
  source: string
  need: string
  band: Band
  stage: StageId
  receivedAt: string
  stageAt: Partial<Record<StageId, string>>
  assessor: string
  appointment: string
  service: string
  hours: number
  outcome: Outcome | null
  advice: string
  checkin: Checkin | null
  /** Answers to earlier check-ins, kept so they can still be copied into the case system. */
  ciPast: { reply: CheckinReply; at: string }[]
  changes: Change[]
  stop: StopRequest | null
  closed: { at: string; reason: string } | null
  prep: Prep | null
  /** Items a worker has marked as copied into the case system, by item id. */
  recorded: Record<string, { at: string }>
  log: LogEntry[]
  texts: TextMessage[]
  updatedAt: string
}

export interface Settings {
  policy: PolicyKey
  system: SystemKey
  lastPull: { at: string; names: string[]; system: string } | null
}

/** One thing a person told Queueless that the case system does not hold yet. */
export interface OutItem {
  id: string
  at: string
  kind: string
  text: string
  done: boolean
  doneAt: string
}
