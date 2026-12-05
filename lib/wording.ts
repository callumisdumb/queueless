/**
 * All the words the public reads, and every text message, live in content/wording.json.
 * Change them there, or on the Wording screen, which saves an override on top of that file.
 */
import defaults from '@/content/wording.json'

export type WordKey = keyof typeof defaults
export type Vars = Record<string, string | number>
export type T = (key: WordKey, vars?: Vars) => string
export type Overrides = Partial<Record<WordKey, string>>

export const DEFAULTS: Record<WordKey, string> = defaults
export const WORD_KEYS = Object.keys(defaults) as WordKey[]
export const MAX_WORDING = 600

export const isWordKey = (k: unknown): k is WordKey => typeof k === 'string' && Object.prototype.hasOwnProperty.call(defaults, k)

/** Swaps {name} markers for values. A marker with no value is left as it is, so a gap is easy to spot. */
export function fill(template: string, vars?: Vars): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (vars && name in vars ? String(vars[name]) : whole))
}

export function makeT(overrides: Overrides = {}): T {
  return (key, vars) => fill(overrides[key] ?? DEFAULTS[key] ?? String(key), vars)
}

/** The {markers} a piece of wording uses, sorted, each once. */
export function markers(text: string): string[] {
  return [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()
}

/** Links are written as [words](https://address). Nothing else in the wording is treated as code. */
export const LINK = /\[([^\]\n]{1,80})\]\((https:\/\/[^\s)]{4,300})\)/g

/** Says what is wrong with a new piece of wording, or returns null when it is fine to save. */
export function checkWording(key: WordKey, value: string): string | null {
  const text = value.trim()
  if (!text) return 'Write something. A line cannot be left empty.'
  if (text.length > MAX_WORDING) return `Keep it under ${MAX_WORDING} characters. This is ${text.length}.`
  const want = markers(DEFAULTS[key])
  const got = markers(text)
  const missing = want.filter((m) => !got.includes(m))
  const extra = got.filter((m) => !want.includes(m))
  if (missing.length) return `Keep ${missing.map((m) => `{${m}}`).join(' and ')} in the text. The page fills it in.`
  if (extra.length) return `Take out ${extra.map((m) => `{${m}}`).join(' and ')}. This text has nothing to fill it with.`
  if (/[<>]/.test(text)) return 'Leave out the < and > signs.'
  /* Take out every link that is written properly. Anything link-shaped that is left over was written wrongly. */
  if (/\]\(/.test(text.replace(LINK, ''))) return 'Write a link as [words](https://address). The address must start with https://.'
  return null
}

export interface WordGroup {
  id: string
  title: string
  hint: string
  prefixes: string[]
}

/** How the Wording screen groups the keys. A key belongs to the first group with a matching prefix. */
export const GROUPS: WordGroup[] = [
  { id: 'team', title: 'Team details', hint: 'The name, phone number and hours shown on every person page and used in texts.', prefixes: ['team.'] },
  { id: 'texts', title: 'Text messages', hint: 'What people are sent. Texts over 160 characters go out as more than one message.', prefixes: ['sms.'] },
  { id: 'ticket', title: 'Tracker: the ticket and the steps', hint: "The yellow ticket at the top of a person's page and the list of steps under it.", prefixes: ['stage.', 'ticket.', 'aim.', 'status.', 'steps.'] },
  { id: 'tracker', title: 'Tracker: the rest of the page', hint: 'Check-ins, buttons, help while you wait, who to call and complaints.', prefixes: ['checkin.', 'note.', 'ready.', 'actions.', 'updates.', 'call.', 'help.', 'disagree.', 'texts.', 'notMe'] },
  { id: 'change', title: 'Telling the team something has changed', hint: 'The change form and the page for saying support is no longer needed.', prefixes: ['change.', 'stop.'] },
  { id: 'prep', title: 'Get-ready questions', hint: 'The six questions people can answer before their visit.', prefixes: ['prep.'] },
  { id: 'updates', title: 'Confirmations and updates', hint: 'The line shown after someone does something, and the entries in their list of updates.', prefixes: ['done.', 'update.'] },
  { id: 'shared', title: 'Finding a request and shared lines', hint: 'The first page, the emergency warning, the demo notes and the lines that appear on more than one page.', prefixes: ['find.', 'notfound.', 'banner.', 'helpline', 'urgent', 'back', 'skip', 'about.'] },
]

export function groupOf(key: WordKey): WordGroup {
  return GROUPS.find((g) => g.prefixes.some((p) => key.startsWith(p))) ?? GROUPS[GROUPS.length - 1]
}
