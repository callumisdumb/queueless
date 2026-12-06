/**
 * Queueless's own store: one small status record per request, the messages on their way to the case system,
 * and a few settings such as the wording. Nothing outside this file talks to queueless.db.
 *
 * There is deliberately no column for a name, address, phone number or date of birth. The records are JSON
 * documents, so the connector's list of allowed fields is the only thing deciding what gets in, and a test
 * checks that list.
 */
import 'server-only'
import { type Db, openDb } from './db'
import { queuelessDbFile } from './paths'
import { type Outgoing, type StatusRecord, isStage } from './types'

const SCHEMA = `
  create table if not exists requests (
    ref text primary key,
    data text not null,
    updated_at text not null
  );
  create table if not exists outbox (
    id text primary key,
    ref text not null,
    data text not null,
    created_at text not null
  );
  create table if not exists settings (
    key text primary key,
    value text not null
  );
`

const db = (): Db => openDb('queueless', queuelessDbFile(), SCHEMA)

function parse(row: { data: string } | undefined): StatusRecord | null {
  if (!row) return null
  try {
    const rec = JSON.parse(row.data) as StatusRecord
    return rec && typeof rec.ref === 'string' && isStage(rec.stage) ? { ...rec, sent: Array.isArray(rec.sent) ? rec.sent : [] } : null
  } catch {
    return null
  }
}

export function getRecord(ref: string): StatusRecord | null {
  return parse(db().prepare('select data from requests where ref = ?').get(ref) as { data: string } | undefined)
}

export function allRecords(): StatusRecord[] {
  const rows = db().prepare('select data from requests order by ref').all() as { data: string }[]
  return rows.map(parse).filter((r): r is StatusRecord => !!r)
}

export function countRecords(): number {
  return (db().prepare('select count(*) as n from requests').get() as { n: number }).n
}

export function putRecord(rec: StatusRecord) {
  db()
    .prepare('insert into requests (ref, data, updated_at) values (?, ?, ?) on conflict(ref) do update set data = excluded.data, updated_at = excluded.updated_at')
    .run(rec.ref, JSON.stringify(rec), new Date().toISOString())
}

export function deleteRecord(ref: string) {
  db().prepare('delete from requests where ref = ?').run(ref)
}

export function deleteAllRecords() {
  const d = db()
  d.transaction(() => {
    d.prepare('delete from requests').run()
    d.prepare('delete from outbox').run()
  }).immediate()
}

/**
 * Reads one record, lets the caller change a copy, and saves it, in one transaction so two requests
 * at the same moment cannot overwrite each other. Returning false from the change means "do not save".
 */
export function changeRecord(ref: string, change: (draft: StatusRecord, d: Db) => boolean): { found: boolean; saved: boolean } {
  const d = db()
  return d
    .transaction(() => {
      const draft = getRecord(ref)
      if (!draft) return { found: false, saved: false }
      if (!change(draft, d)) return { found: true, saved: false }
      putRecord(draft)
      return { found: true, saved: true }
    })
    .immediate()
}

/** Runs some reads and writes as one transaction. */
export function inTransaction<R>(work: () => R): R {
  return db().transaction(work).immediate()
}

/* ---------- messages on their way to the case system ---------- */

/** Adds a message to the outbox. Pass the open database when calling from inside changeRecord. */
export function addOutgoing(msg: Outgoing, d: Db = db()) {
  d.prepare('insert into outbox (id, ref, data, created_at) values (?, ?, ?, ?)').run(msg.id, msg.ref, JSON.stringify(msg), msg.at)
}

export function listOutgoing(): Outgoing[] {
  const rows = db().prepare('select data from outbox order by created_at').all() as { data: string }[]
  return rows.flatMap((row) => {
    try {
      return [JSON.parse(row.data) as Outgoing]
    } catch {
      return []
    }
  })
}

export function deleteOutgoing(id: string) {
  db().prepare('delete from outbox where id = ?').run(id)
}

/**
 * Writes everything into the main database file and empties the write-ahead log, so that a message which has been
 * passed on and deleted is not left behind in the log either.
 */
export function flushLog() {
  db().pragma('wal_checkpoint(TRUNCATE)')
}

export function countOutgoing(): number {
  return (db().prepare('select count(*) as n from outbox').get() as { n: number }).n
}

/* ---------- settings ---------- */

export function getSetting(key: string): string | null {
  const row = db().prepare('select value from settings where key = ?').get(key) as { value: string } | undefined
  return row ? row.value : null
}

export function setSetting(key: string, value: string) {
  db().prepare('insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value').run(key, value)
}

export function deleteSetting(key: string) {
  db().prepare('delete from settings where key = ?').run(key)
}
