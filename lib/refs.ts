/**
 * Reference numbers.
 *
 * A reference is 8 characters from an alphabet that leaves out letters and numbers people mix up
 * (I, L, O and U, and the numbers 0 and 1). The last character is a check character, worked out from
 * the other 7 with the Luhn mod N method, so most typing mistakes are caught before any lookup.
 * The check character is not a secret. It only helps people type the reference correctly.
 */
import crypto from 'node:crypto'

export const REF_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'
export const REF_LENGTH = 8
const N = REF_ALPHABET.length

const codeOf = (ch: string) => REF_ALPHABET.indexOf(ch)

/** The check character for a 7 character stem. */
export function checkChar(stem: string): string {
  let factor = 2
  let sum = 0
  for (let i = stem.length - 1; i >= 0; i--) {
    const code = codeOf(stem[i])
    if (code < 0) throw new Error('Not a reference character')
    let addend = factor * code
    factor = factor === 2 ? 1 : 2
    addend = Math.floor(addend / N) + (addend % N)
    sum += addend
  }
  return REF_ALPHABET[(N - (sum % N)) % N]
}

/** True when every character is allowed and the check character is right. */
export function isValidRef(ref: string): boolean {
  if (ref.length !== REF_LENGTH || [...ref].some((ch) => codeOf(ch) < 0)) return false
  return checkChar(ref.slice(0, -1)) === ref.slice(-1)
}

/** A new random reference. */
export function makeRef(): string {
  const bytes = crypto.randomBytes(REF_LENGTH * 2)
  let stem = ''
  /* 256 is not a multiple of 30, so values at the top are skipped to keep every character equally likely. */
  for (const b of bytes) {
    if (b >= 240) continue
    stem += REF_ALPHABET[b % N]
    if (stem.length === REF_LENGTH - 1) break
  }
  return stem.length === REF_LENGTH - 1 ? stem + checkChar(stem) : makeRef()
}

/** What someone typed, with spaces and dashes taken out and letters made capitals. It may still not be a real reference. */
export function cleanRef(input: unknown): string {
  return String(input ?? '')
    .toUpperCase()
    .replace(/[\s\-–—._]/g, '')
    .slice(0, 40)
}

/** K7MR4QXD shown as K7MR 4QXD, which is easier to read out and to copy. */
export function showRef(ref: string): string {
  return ref.length === REF_LENGTH ? `${ref.slice(0, 4)} ${ref.slice(4)}` : ref
}
