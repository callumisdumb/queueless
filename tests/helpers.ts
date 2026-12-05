import { demoCases } from '@/content/demo'
import type { Ctx } from '@/lib/mutations'
import type { Case, PolicyKey } from '@/lib/types'
import { makeT } from '@/lib/wording'

export const t = makeT()
export const link = (ref: string) => `queueless.example/t/${ref}`

/** Midday on a Wednesday in winter, so nothing sits near midnight, a weekend or a clock change. */
export const NOW = Date.UTC(2026, 11, 9, 12, 0, 0)

export function people(now = NOW): Record<string, Case> {
  return Object.fromEntries(demoCases(now, t, link).map((c) => [c.ref, c]))
}

export function ctx(policy: PolicyKey = 'north', now = NOW): Ctx {
  return { t, now, link, policy, system: 'Eclipse' }
}
