/**
 * The server's secret key. It signs the sign-in cookies and makes the keyed hash of each date of birth.
 *
 * Set SESSION_SECRET to at least 32 random characters, for example the output of `openssl rand -hex 32`.
 * If it is not set, the server makes a random key the first time it starts and keeps it in a file next to the
 * database, readable only by the server's own user. Every server behind one address must share the same key,
 * so set SESSION_SECRET for anything with more than one server.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { queuelessDbFile } from './paths'

const holder = globalThis as unknown as { __queuelessSecret?: { source: string; key: Buffer } }

const sha256 = (value: string | Buffer) => crypto.createHash('sha256').update(value).digest()

function rawSecret(): string {
  const fromEnv = process.env.SESSION_SECRET || ''
  if (fromEnv) {
    if (fromEnv.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters. Make one with: openssl rand -hex 32')
    return fromEnv
  }
  const db = queuelessDbFile()
  if (db === ':memory:') return 'memory'
  const file = path.join(path.dirname(db), '.queueless-secret')
  const read = () => {
    try {
      return fs.readFileSync(file, 'utf8').trim()
    } catch {
      return ''
    }
  }
  const existing = read()
  if (existing.length >= 32) return existing
  fs.mkdirSync(path.dirname(file), { recursive: true })
  try {
    fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600, flag: 'wx' })
  } catch {
    /* Another process wrote it first. Use theirs. */
  }
  return read()
}

/** The key, made once per process. */
export function serverSecret(): Buffer {
  const source = `${process.env.SESSION_SECRET || ''}|${queuelessDbFile()}`
  if (holder.__queuelessSecret?.source === source) return holder.__queuelessSecret.key
  const raw = rawSecret()
  /* With an in-memory database there is no file to keep a key in, so the key lives as long as the process. */
  const key = raw === 'memory' ? crypto.randomBytes(32) : sha256(`queueless:${raw}`)
  holder.__queuelessSecret = { source, key }
  return key
}

/** A short fingerprint of the key, so the service can tell when the key has changed. It reveals nothing about the key. */
export const secretId = () => sha256(Buffer.concat([Buffer.from('id:'), serverSecret()])).toString('hex').slice(0, 12)

/** A keyed hash. The same input gives the same output only on a server that has the key. */
export function keyedHash(purpose: string, value: string): string {
  return crypto.createHmac('sha256', serverSecret()).update(`${purpose}:${value}`).digest('base64url')
}
