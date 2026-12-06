/**
 * Example values for the Wording page, so staff can read a line the way people will see it.
 * They are made up and belong to nobody.
 */
import { EXAMPLE_REF, checkUrl } from './service'
import { showRef } from './refs'
import { type T, type WordKey, markers } from './wording'

export function exampleVars(key: WordKey): Record<string, string | number> {
  const text = key.startsWith('sms.')
  return {
    ref: showRef(EXAMPLE_REF),
    example: showRef(EXAMPLE_REF),
    date: text ? 'Thursday 10 December' : 'Thursday 10 December 2026',
    time: '2pm',
    link: checkUrl(),
    how: 'at your home',
    tries: 2,
    max: 500,
    parts: 'a month',
    n: 23,
  }
}

/** The line filled in with example values, or null when it has nothing to fill in. */
export function example(key: WordKey, t: T, raw: string): string | null {
  const own = markers(raw)
  return own.length ? t(key, exampleVars(key)) : null
}
