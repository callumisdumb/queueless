/**
 * Settings that apply across the service: demo mode, the public address and the wording.
 */
import 'server-only'
import { ukDate } from './dates'
import { checkChar } from './refs'
import { getSetting, setSetting } from './store'
import { sector } from './sector'
import { type Overrides, type T, type WordKey, baseWording, isWordKey, makeT } from './wording'

/** Demo mode shows the prototype notes and the demo case system. Turn it off with QUEUELESS_DEMO=off. */
export const demoMode = () => process.env.QUEUELESS_DEMO !== 'off'

/** The address of the service, as it goes into text messages. Set QUEUELESS_URL to the real one. */
export function publicUrl(): string {
  const raw = (process.env.QUEUELESS_URL || 'https://queueless.example').trim().replace(/\/+$/, '')
  return /^https?:\/\//.test(raw) ? raw : `https://${raw}`
}

export const checkUrl = () => `${publicUrl()}/check`

/** A reference number in the right format that belongs to nobody, for hints and examples. */
export const EXAMPLE_REF = `N4PW7TB${checkChar('N4PW7TB')}`

export const today = (now = Date.now()) => ukDate(now)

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

export function words(): { t: T; overrides: Overrides; base: Record<WordKey, string> } {
  const overrides = readOverrides()
  const base = baseWording(sector())
  return { t: makeT(overrides, base), overrides, base }
}
