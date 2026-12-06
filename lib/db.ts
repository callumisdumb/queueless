/**
 * Opens a SQLite file once per process and keeps it open.
 * Each store passes in its own file and table definitions, so the two stores never share a file.
 */
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

export type Db = Database.Database

const holder = globalThis as unknown as { __queuelessDbs?: Map<string, Db> }

export function openDb(name: string, file: string, schema: string): Db {
  holder.__queuelessDbs ??= new Map()
  const key = `${name}|${file}`
  const open = holder.__queuelessDbs.get(key)
  if (open) return open
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new Database(file)
  db.pragma('journal_mode = WAL')
  db.pragma('busy_timeout = 5000')
  /* Deleted rows are overwritten with zeros, so a message passed on and deleted cannot be read back from the file. */
  db.pragma('secure_delete = ON')
  db.exec(schema)
  holder.__queuelessDbs.set(key, db)
  return db
}

/** Closes every open file. Only the tests need this. */
export function closeAll() {
  for (const db of holder.__queuelessDbs?.values() ?? []) db.close()
  holder.__queuelessDbs?.clear()
}
