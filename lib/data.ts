/**
 * What a page needs before it can render: the records, the settings and the wording.
 * Everything is read at the moment of the request, never at build time.
 */
import 'server-only'
import { connection } from 'next/server'
import { demoCases } from '@/content/demo'
import { isPolicyKey } from '@/content/policies'
import { SYSTEMS, isSystemKey } from '@/content/systems'
import type { Ctx } from './mutations'
import { addCases, changeCase, countCases, getCase, getSetting, listCases, setSetting } from './store'
import type { Case, Settings } from './types'
import { type Overrides, type T, isWordKey, makeT } from './wording'

/** Demo mode shows the banner, the list of made-up people and the reset button. Turn it off with QUEUELESS_DEMO=off. */
export const demoMode = () => process.env.QUEUELESS_DEMO !== 'off'

/** The address that goes into texts. Set QUEUELESS_HOST to the real one. */
export function publicHost(): string {
  return (process.env.QUEUELESS_HOST || 'queueless.example').replace(/^https?:\/\//, '').replace(/\/+$/, '')
}
export const trackerLink = (ref: string) => `${publicHost()}/t/${ref}`

export function readOverrides(): Overrides {
  try {
    const raw = JSON.parse(getSetting('wording') || '{}') as Record<string, unknown>
    const out: Overrides = {}
    for (const [k, v] of Object.entries(raw)) if (isWordKey(k) && typeof v === 'string' && v.trim()) out[k] = v
    return out
  } catch {
    return {}
  }
}

export function writeOverrides(overrides: Overrides) {
  setSetting('wording', JSON.stringify(overrides))
}

export function readSettings(): Settings {
  const policy = getSetting('policy')
  const system = getSetting('system')
  let lastPull: Settings['lastPull'] = null
  try {
    const p = JSON.parse(getSetting('lastPull') || 'null')
    if (p && typeof p.at === 'string' && Array.isArray(p.names)) lastPull = { at: p.at, names: p.names.map(String), system: String(p.system || '') }
  } catch {
    lastPull = null
  }
  return { policy: isPolicyKey(policy) ? policy : 'north', system: isSystemKey(system) ? system : 'eclipse', lastPull }
}

/** Puts the made-up people in place the first time the demo runs against an empty database. */
function seedIfEmpty(now: number, t: T) {
  if (demoMode() && countCases() === 0) addCases(demoCases(now, t, trackerLink))
}

export interface Loaded {
  now: number
  t: T
  overrides: Overrides
  settings: Settings
  cases: Case[]
}

export async function load(): Promise<Loaded> {
  await connection()
  const now = Date.now()
  const overrides = readOverrides()
  const t = makeT(overrides)
  seedIfEmpty(now, t)
  return { now, t, overrides, settings: readSettings(), cases: listCases() }
}

export async function loadOne(ref: string): Promise<Omit<Loaded, 'cases'> & { c: Case | null }> {
  await connection()
  const now = Date.now()
  const overrides = readOverrides()
  const t = makeT(overrides)
  seedIfEmpty(now, t)
  return { now, t, overrides, settings: readSettings(), c: ref ? getCase(ref) : null }
}

/** Everything a change needs to know about the moment it happens. */
export function context(): Ctx {
  const settings = readSettings()
  return { t: makeT(readOverrides()), now: Date.now(), link: trackerLink, policy: settings.policy, system: SYSTEMS[settings.system].name }
}

/** Runs one change against one record and stamps it with the time. */
export function act<R>(ref: string, change: (draft: Case, ctx: Ctx) => R) {
  const ctx = context()
  return changeCase(ref, (draft) => {
    const result = change(draft, ctx)
    draft.updatedAt = new Date(ctx.now).toISOString()
    return result
  })
}
