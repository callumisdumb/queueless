/**
 * Every word the public reads, and every text message, lives in content/wording.json.
 * Change a line there, or on the staff Wording page, which saves a change on top of that file.
 *
 * Words in curly brackets are filled in by the page. {team}, {org}, {phone}, {hours} and {email} can be used
 * in any line: they come from the team details. Others, such as {date}, only work in the line that has them.
 * A line whose key ends in ".list" is shown as a bulleted list, one item per line.
 */
import privatePreset from '@/content/presets/private.json'
import defaults from '@/content/wording.json'
import type { Sector } from './sector'

export type WordKey = keyof typeof defaults
export type Vars = Record<string, string | number>
export type T = (key: WordKey, vars?: Vars) => string
export type Overrides = Partial<Record<WordKey, string>>

export const DEFAULTS: Record<WordKey, string> = defaults
export const WORD_KEYS = Object.keys(defaults) as WordKey[]
export const MAX_WORDING = 800

/** Markers every line may use, filled in from the team details. */
export const COMMON: Record<string, WordKey> = {
  team: 'team.name',
  org: 'team.org',
  phone: 'team.phone',
  hours: 'team.hours',
  email: 'team.email',
}

export const isWordKey = (k: unknown): k is WordKey => typeof k === 'string' && Object.prototype.hasOwnProperty.call(defaults, k)

/**
 * Lines that read differently for a private provider, such as where complaints go.
 * They sit between the wording file and the changes saved on the Wording page.
 */
export const PRESETS: Record<Sector, Overrides> = { public: {}, private: privatePreset as Overrides }

/** The wording a sector starts from, before any changes saved on the Wording page. */
export function baseWording(sector: Sector): Record<WordKey, string> {
  return { ...DEFAULTS, ...PRESETS[sector] }
}

/** Swaps {name} markers for values. A marker with no value is left as it is, so a gap is easy to spot. */
export function fill(template: string, vars?: Vars): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (vars && name in vars ? String(vars[name]) : whole))
}

export function makeT(overrides: Overrides = {}, base: Record<WordKey, string> = DEFAULTS): T {
  const raw = (key: WordKey) => overrides[key] ?? base[key] ?? String(key)
  const common: Vars = {}
  for (const [marker, key] of Object.entries(COMMON)) common[marker] = raw(key)
  return (key, vars) => fill(raw(key), { ...common, ...vars })
}

/** The {markers} a piece of wording uses, sorted, each once. */
export function markers(text: string): string[] {
  return [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()
}

/** The markers a line must keep: its own, not the common ones. */
export const requiredMarkers = (key: WordKey) => markers(DEFAULTS[key]).filter((m) => !(m in COMMON))

/** Lines of a ".list" key. */
export const lines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

/**
 * Links are written as [words](https://address) or, for a page on this site, [words](/page).
 * Nothing else in the wording is treated as code.
 */
export const LINK = /\[([^\]\n]{1,100})\]\((https:\/\/[^\s)]{4,300}|\/[a-z0-9/#-]{0,100})\)/g

/** Says what is wrong with a new piece of wording, or returns null when it is fine to save. */
export function checkWording(key: WordKey, value: string): string | null {
  const text = value.trim()
  if (!text) return 'Enter some words. A line cannot be empty.'
  if (text.length > MAX_WORDING) return `Wording must be ${MAX_WORDING} characters or fewer. This is ${text.length}.`
  const want = requiredMarkers(key)
  const allowed = new Set([...markers(DEFAULTS[key]), ...Object.keys(COMMON)])
  const got = markers(text)
  const missing = want.filter((m) => !got.includes(m))
  const extra = got.filter((m) => !allowed.has(m))
  if (missing.length) return `Keep ${missing.map((m) => `{${m}}`).join(' and ')} in the wording. The page fills it in.`
  if (extra.length) return `Take out ${extra.map((m) => `{${m}}`).join(' and ')}. Nothing fills it in on this line.`
  if (/[<>]/.test(text)) return 'Take out the < and > signs.'
  if (!key.endsWith('.list') && /\n/.test(text)) return 'Keep this wording on one line.'
  /* Take out every link that is written properly. Anything link-shaped that is left over was written wrongly. */
  if (/\]\(/.test(text.replace(LINK, ''))) return 'Write a link as [words](https://address) or [words](/page).'
  return null
}

export interface WordGroup {
  id: string
  title: string
  hint: string
  prefixes: string[]
}

/** How the Wording page groups the lines. A line belongs to the first group with a matching prefix. */
export const GROUPS: WordGroup[] = [
  { id: 'team', title: 'Team details', hint: 'The name, phone number, hours and email used on every page and in texts.', prefixes: ['team.'] },
  { id: 'texts', title: 'Text messages', hint: 'Texts sent when a request moves on. A text over 160 characters is sent as more than one.', prefixes: ['sms.'] },
  { id: 'start', title: 'Start page', hint: 'The first page people see.', prefixes: ['start.'] },
  { id: 'check', title: 'Entering details', hint: 'Where people enter their reference number and date of birth, and the error messages.', prefixes: ['check.'] },
  { id: 'status', title: 'Request page', hint: 'What people see about their request at each stage.', prefixes: ['status.', 'visit.', 'step.', 'sent.'] },
  { id: 'forms', title: 'Questions and messages', hint: 'Answering the check-in question, telling the team about a change and closing a request.', prefixes: ['still.', 'changed.', 'notNeeded.', 'count.', 'done.'] },
  { id: 'other', title: 'Other pages', hint: 'Contact, signing out, page not found and problem pages.', prefixes: ['contact.', 'signedOut.', 'timeout.', 'notFound.', 'problem.'] },
  { id: 'frame', title: 'Banner, menu and footer', hint: 'The prototype banner, the menu, the footer and the test details shown in demo mode.', prefixes: ['phase.', 'nav.', 'footer.', 'demo.'] },
  { id: 'shared', title: 'Shared lines', hint: 'The service name, the prototype banner and lines used on several pages.', prefixes: [''] },
]

export function groupOf(key: WordKey): WordGroup {
  return GROUPS.find((g) => g.prefixes.some((p) => key.startsWith(p))) ?? GROUPS[GROUPS.length - 1]
}
