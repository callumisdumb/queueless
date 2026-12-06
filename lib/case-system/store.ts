/**
 * The demo case system's own database, a separate file from Queueless's. Only the demo case system
 * pages and the demo connector read it.
 */
import 'server-only'
import { type Db, openDb } from '../db'
import { caseSystemDbFile } from '../paths'
import type { CsPerson } from './types'

const SCHEMA = `
  create table if not exists people (
    id text primary key,
    ref text not null unique,
    data text not null
  );
`

const db = (): Db => openDb('case-system', caseSystemDbFile(), SCHEMA)

const parse = (row: { data: string } | undefined): CsPerson | null => {
  if (!row) return null
  try {
    return JSON.parse(row.data) as CsPerson
  } catch {
    return null
  }
}

export function listPeople(): CsPerson[] {
  const rows = db().prepare('select data from people order by id').all() as { data: string }[]
  return rows.map(parse).filter((p): p is CsPerson => !!p)
}

export const countPeople = () => (db().prepare('select count(*) as n from people').get() as { n: number }).n

export const getPerson = (id: string) => parse(db().prepare('select data from people where id = ?').get(id) as { data: string } | undefined)

export const getPersonByRef = (ref: string) => parse(db().prepare('select data from people where ref = ?').get(ref) as { data: string } | undefined)

export function putPerson(p: CsPerson) {
  db()
    .prepare('insert into people (id, ref, data) values (?, ?, ?) on conflict(id) do update set ref = excluded.ref, data = excluded.data')
    .run(p.id, p.ref, JSON.stringify(p))
}

export function replacePeople(people: CsPerson[]) {
  const d = db()
  d.transaction(() => {
    d.prepare('delete from people').run()
    for (const p of people) putPerson(p)
  }).immediate()
}

/** Changes one person in a single transaction. Returning false from the change means "do not save". */
export function changePerson<R>(find: { id: string } | { ref: string }, change: (p: CsPerson) => R | false): R | false | null {
  const d = db()
  return d
    .transaction(() => {
      const p = 'id' in find ? getPerson(find.id) : getPersonByRef(find.ref)
      if (!p) return null
      const result = change(p)
      if (result !== false) putPerson(p)
      return result
    })
    .immediate()
}
