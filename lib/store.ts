/**
 * Where the records are kept: one SQLite file, each request stored as a JSON document.
 * Nothing outside this file talks to the database, so swapping it for Postgres or a
 * council-hosted database later means rewriting this one module.
 */
import 'server-only'
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { normalise } from './rules'
import type { Case } from './types'

type Db = Database.Database
const holder = globalThis as unknown as { __queueless?: { db: Db; file: string } }

export function dbFile(): string {
  return process.env.QUEUELESS_DB || path.join(process.cwd(), 'data', 'queueless.db')
}

function open(): Db {
  const file = dbFile()
  if (holder.__queueless?.file === file) return holder.__queueless.db
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  db.exec(`
    create table if not exists cases (
      ref text primary key,
      data text not null,
      updated_at text not null
    );
    create table if not exists settings (
      key text primary key,
      value text not null
    );
  `)
  holder.__queueless = { db, file }
  return db
}

/** Closes the file. Only the tests need this. */
export function closeStore() {
  holder.__queueless?.db.close()
  holder.__queueless = undefined
}

const parse = (row: { ref: string; data: string } | undefined): Case | null => {
  if (!row) return null
  try {
    return normalise(JSON.parse(row.data), row.ref)
  } catch {
    return null
  }
}

export function countCases(): number {
  return (open().prepare('select count(*) as n from cases').get() as { n: number }).n
}

export function listCases(): Case[] {
  const rows = open().prepare('select ref, data from cases order by ref').all() as { ref: string; data: string }[]
  return rows.map(parse).filter((c): c is Case => !!c)
}

export function getCase(ref: string): Case | null {
  return parse(open().prepare('select ref, data from cases where ref = ?').get(ref) as { ref: string; data: string } | undefined)
}

/** Adds records that are not there yet and leaves existing ones alone. Returns the ones it added. */
export function addCases(cases: Case[]): Case[] {
  const db = open()
  const insert = db.prepare('insert or ignore into cases (ref, data, updated_at) values (?, ?, ?)')
  const added: Case[] = []
  db.transaction(() => {
    for (const c of cases) {
      if (insert.run(c.ref, JSON.stringify(c), c.updatedAt || new Date().toISOString()).changes) added.push(c)
    }
  }).immediate()
  return added
}

/** Throws away every record and starts again with the ones given. Used to reset the demo. */
export function replaceCases(cases: Case[]) {
  const db = open()
  const insert = db.prepare('insert into cases (ref, data, updated_at) values (?, ?, ?)')
  db.transaction(() => {
    db.prepare('delete from cases').run()
    for (const c of cases) insert.run(c.ref, JSON.stringify(c), c.updatedAt || new Date().toISOString())
  }).immediate()
}

export type Changed<R> = { found: false } | { found: true; saved: boolean; result: R }

/**
 * Reads one record, lets the caller change a copy, and saves it, all in one database transaction
 * so two people acting at once cannot overwrite each other. A change that reports ok: false is not saved.
 */
export function changeCase<R>(ref: string, change: (draft: Case) => R): Changed<R> {
  const db = open()
  return db
    .transaction((): Changed<R> => {
      const draft = getCase(ref)
      if (!draft) return { found: false }
      const result = change(draft)
      const refused = !!result && typeof result === 'object' && 'ok' in result && (result as { ok: unknown }).ok === false
      if (!refused) {
        db.prepare('update cases set data = ?, updated_at = ? where ref = ?').run(JSON.stringify(draft), draft.updatedAt || new Date().toISOString(), ref)
      }
      return { found: true, saved: !refused, result }
    })
    .immediate()
}

export function getSetting(key: string): string | null {
  const row = open().prepare('select value from settings where key = ?').get(key) as { value: string } | undefined
  return row ? row.value : null
}

export function setSetting(key: string, value: string) {
  open().prepare('insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value').run(key, value)
}

export function deleteSetting(key: string) {
  open().prepare('delete from settings where key = ?').run(key)
}
