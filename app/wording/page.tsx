import Link from 'next/link'
import { restoreAllWording, restoreWording, saveWording } from '@/app/actions'
import { StaffShell } from '@/components/shell'
import { Notice, type Search, doneCode, one } from '@/components/ui'
import { requireStaff } from '@/lib/auth'
import { load, trackerLink } from '@/lib/data'
import { example } from '@/lib/examples'
import { STAFF_NOTICES } from '@/lib/notices'
import { outItems } from '@/lib/rules'
import { textSize } from '@/lib/sms'
import { DEFAULTS, GROUPS, MAX_WORDING, WORD_KEYS, type WordKey, checkWording, groupOf, isWordKey, markers } from '@/lib/wording'

export const instant = false
export const metadata = { title: 'Wording' }

const LONGER: Record<string, string> = { q: 'question', sms: 'text', cis: 'Care Information Scotland' }

/**
 * Turns a key such as status.notFunded.body into words a person can scan: "Status, not funded, body".
 * Where a whole group shares one prefix, such as "sms.", the prefix is dropped because the heading already says it.
 */
function plain(key: WordKey): string {
  const group = groupOf(key)
  const prefix = group.prefixes.length === 1 && key.startsWith(group.prefixes[0]) ? group.prefixes[0] : ''
  const words = key
    .slice(prefix.length)
    .split('.')
    .map((part) => LONGER[part] ?? part.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
    .join(', ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export default async function WordingPage({ searchParams }: { searchParams: Search }) {
  await requireStaff('/wording')
  const sp = await searchParams
  const { t, overrides, cases, now } = await load()
  const owed = cases.reduce((n, c) => n + outItems(c, t).filter((i) => !i.done).length, 0)

  const q = one(sp.q).trim().slice(0, 60)
  const needle = q.toLowerCase()
  const editing = one(sp.edit)
  const draft = one(sp.draft).slice(0, 700)
  /* The problem is worked out again here from the draft, never taken from the address bar. An empty draft is a problem too. */
  const problem = isWordKey(editing) ? checkWording(editing, draft) : null
  const changed = Object.keys(overrides).length
  /* One group at a time keeps the page light. A search looks across every group. */
  const editGroup = isWordKey(editing) ? groupOf(editing).id : ''
  const picked = GROUPS.find((g) => g.id === (one(sp.g) || editGroup)) ?? GROUPS[0]
  const shown = WORD_KEYS.filter((key) => (needle ? `${key} ${DEFAULTS[key]} ${overrides[key] ?? ''}`.toLowerCase().includes(needle) : groupOf(key).id === picked.id))
  const groups = GROUPS.map((group) => ({ group, keys: shown.filter((key) => groupOf(key).id === group.id) })).filter((x) => x.keys.length)
  const changedIn = (id: string) => WORD_KEYS.filter((key) => overrides[key] !== undefined && groupOf(key).id === id).length
  const notice = STAFF_NOTICES[doneCode(sp, now)]

  return (
    <StaffShell t={t} active="wording" owed={owed}>
      <main className="std" id="main" tabIndex={-1}>
        <div className="stack">
          <h1 className="page-h">Wording</h1>
          <p>Every line the public reads and every text they are sent. Change one here and it is live straight away, with no code to touch.</p>
          <p className="hint">
            Words in curly brackets, such as {'{first}'} or {'{date}'}, are filled in by the page, so keep them in. Write a link as [words](https://address). The
            originals live in the file content/wording.json, and what is saved here sits on top of them.
          </p>
        </div>
        {notice ? <Notice>{notice}</Notice> : null}

        <form action="/wording" method="get" role="search" className="panel">
          <div className="fieldrow">
            <label className="field" htmlFor="w-q">
              Find a line by a word in it
              <input type="search" id="w-q" name="q" defaultValue={q} aria-describedby="w-q-hint" />
            </label>
            <button type="submit" className="btn small">
              Search
            </button>
            {q ? (
              <Link className="btn quiet small" href="/wording" prefetch={false}>
                Back to the groups
              </Link>
            ) : null}
          </div>
          <p className="hint" id="w-q-hint">
            For example: assessor, 999 or booked.
          </p>
        </form>
        <nav className="tools" aria-label="Groups of wording">
          {GROUPS.map((g) => (
            <Link key={g.id} className="chip" href={`/wording?g=${g.id}`} prefetch={false} aria-current={!needle && g.id === picked.id ? 'true' : undefined}>
              {g.title}
              {changedIn(g.id) ? <span className="vh">, {changedIn(g.id)} changed</span> : null}
            </Link>
          ))}
        </nav>
        <p className="hint" id="w-count">
          Showing {shown.length} of {WORD_KEYS.length} lines. {changed === 0 ? 'None have been changed.' : `${changed} ${changed === 1 ? 'has' : 'have'} been changed.`}
        </p>

        {groups.length === 0 ? <p className="panel">No lines match that. Try a different word.</p> : null}

        {groups.map(({ group, keys }) => (
          <section key={group.id} className="panel" aria-labelledby={`g-${group.id}`}>
            <h2 id={`g-${group.id}`}>{group.title}</h2>
            <p className="hint">{group.hint}</p>
            <ul className="words" role="list">
              {keys.map((key) => {
                const isChanged = overrides[key] !== undefined
                const current = overrides[key] ?? DEFAULTS[key]
                const failing = editing === key && !!problem
                const value = failing ? draft : current
                const fills = markers(DEFAULTS[key])
                const reads = example(key, t, trackerLink)
                const size = key.startsWith('sms.') ? textSize(reads ?? current) : null
                const describedBy = [fills.length ? `m-${key}` : '', failing ? `e-${key}` : ''].filter(Boolean).join(' ') || undefined
                return (
                  <li key={key} className="word" id={`w-${key}`}>
                    <form action={saveWording} className="stack">
                      <input type="hidden" name="key" value={key} />
                      {q ? <input type="hidden" name="q" value={q} /> : null}
                      {q ? null : <input type="hidden" name="g" value={picked.id} />}
                      <label className="field" htmlFor={`f-${key}`}>
                        <span>
                          {plain(key)}
                          {isChanged ? <span className="changed">Changed</span> : null}
                        </span>
                        <textarea
                          id={`f-${key}`}
                          name="value"
                          rows={Math.min(8, Math.max(1, Math.ceil(value.length / 44)))}
                          defaultValue={value}
                          maxLength={MAX_WORDING + 100}
                          required
                          aria-invalid={failing ? true : undefined}
                          aria-describedby={describedBy}
                        />
                      </label>
                      {fills.length ? (
                        <p className="hint" id={`m-${key}`}>
                          Filled in by the page: {fills.map((m) => `{${m}}`).join(', ')}
                        </p>
                      ) : null}
                      {reads ? (
                        <p className="eg">
                          <span>Reads as</span> {reads}
                        </p>
                      ) : null}
                      {size ? (
                        <p className="hint">
                          {reads ? 'That example is' : 'This is'} {size.length} characters, sent as {size.parts === 1 ? '1 text' : `${size.parts} texts`}.
                          {size.odd.length ? ` It uses ${size.odd.join(' ')}, which leaves room for fewer characters in each text.` : ''}
                        </p>
                      ) : null}
                      {failing ? (
                        <p className="err" id={`e-${key}`} role="alert">
                          {problem}
                        </p>
                      ) : null}
                      {isChanged ? <p className="was">Original: {DEFAULTS[key]}</p> : null}
                      <div className="rowgap">
                        <button type="submit" className="btn small">
                          Save<span className="vh"> {plain(key)}</span>
                        </button>
                        {isChanged ? (
                          <button type="submit" formAction={restoreWording} formNoValidate className="btn quiet small">
                            Use the original<span className="vh"> for {plain(key)}</span>
                          </button>
                        ) : null}
                        <code>{key}</code>
                      </div>
                    </form>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        {changed ? (
          <details className="panel" id="restore-all">
            <summary>Put every line back to the original</summary>
            <form action={restoreAllWording} className="stack">
              <p>
                This undoes {changed === 1 ? 'the one change' : `all ${changed} changes`} made on this page. It cannot be undone.
              </p>
              <div className="rowgap">
                <button type="submit" className="btn small">
                  Put everything back
                </button>
              </div>
            </form>
          </details>
        ) : null}
      </main>
    </StaffShell>
  )
}
