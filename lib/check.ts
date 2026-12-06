/**
 * Checking a reference number and date of birth.
 *
 * Mistakes in the format, such as a missing month or a reference that is too short, are pointed out
 * without counting as a try. A well-formed reference and date of birth that do not match count as one
 * failed try for that reference and one for the caller. 5 for a reference, or 10 from one caller, and
 * that reference or caller waits an hour. The message never says which of the two details was wrong.
 */
import 'server-only'
import crypto from 'node:crypto'
import { dobCheck } from './connector'
import { type Part, missingWords, readDob } from './dob'
import { brakes } from './limits'
import { cleanRef, isValidRef } from './refs'
import { removalDate } from './retention'
import { EXAMPLE_REF, today } from './service'
import { deleteRecord, getRecord } from './store'
import { showRef } from './refs'
import type { T } from './wording'

export interface CheckInput {
  ref: string
  day: string
  month: string
  year: string
}

export interface CheckError {
  field: 'ref' | 'dob'
  text: string
}

export type CheckResult =
  | { kind: 'ok'; ref: string }
  | { kind: 'locked' }
  | { kind: 'errors'; errors: CheckError[]; dobParts: Part[]; triesLeft: number | null }

const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

export function checkDetails(input: CheckInput, caller: string, t: T, now = Date.now()): CheckResult {
  const b = brakes()
  if (b.personCaller.blocked(caller, now)) return { kind: 'locked' }

  const errors: CheckError[] = []
  let dobParts: Part[] = []
  const ref = cleanRef(input.ref)
  if (!ref) errors.push({ field: 'ref', text: t('check.error.refEmpty') })
  else if (!isValidRef(ref)) errors.push({ field: 'ref', text: t('check.error.refFormat', { example: showRef(EXAMPLE_REF) }) })

  const dob = readDob(input.day, input.month, input.year, today(now))
  if (!dob.ok) {
    dobParts = dob.problem.parts
    const text = {
      empty: t('check.error.dobEmpty'),
      missing: t('check.error.dobMissing', { parts: missingWords(dob.problem.parts) }),
      year: t('check.error.dobYear'),
      real: t('check.error.dobReal'),
      past: t('check.error.dobPast'),
    }[dob.problem.kind]
    errors.push({ field: 'dob', text })
  }
  if (errors.length || !dob.ok) return { kind: 'errors', errors, dobParts, triesLeft: null }

  if (b.personRef.blocked(ref, now)) return { kind: 'locked' }

  let rec = getRecord(ref)
  if (rec?.closed && removalDate(rec.closed.on) <= today(now)) {
    deleteRecord(ref)
    rec = null
  }
  /* Work out the hash even when there is no record, so a missing reference takes as long to answer as a wrong date of birth. */
  const given = dobCheck(ref, dob.ymd)
  const matched = !!rec && same(rec.dobCheck, given)
  if (matched) {
    b.personRef.clear(ref)
    return { kind: 'ok', ref }
  }

  b.personRef.fail(ref, now)
  b.personCaller.fail(caller, now)
  if (b.personRef.blocked(ref, now) || b.personCaller.blocked(caller, now)) return { kind: 'locked' }
  const left = Math.min(b.personRef.left(ref, now), b.personCaller.left(caller, now))
  return { kind: 'errors', errors: [{ field: 'ref', text: t('check.error.noMatch') }], dobParts: [], triesLeft: left <= 3 ? left : null }
}
