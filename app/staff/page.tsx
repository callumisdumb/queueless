import Link from 'next/link'
import { setPolicy } from '@/app/actions'
import { AutoRefresh } from '@/components/client'
import { StaffShell } from '@/components/shell'
import { CasePanel, ListTools, QueueRow } from '@/components/staff'
import { Keep, Notice, type Search, doneCode, one } from '@/components/ui'
import { POLICIES, POLICY_ORDER } from '@/content/policies'
import { requireStaff } from '@/lib/auth'
import { load } from '@/lib/data'
import { fmtHours, people } from '@/lib/format'
import { STAFF_ERRORS, STAFF_NOTICES } from '@/lib/notices'
import { QUEUE_FILTERS, assessed, cleanRef, filterQueue, finished, flags, isQueueFilter, outItems } from '@/lib/rules'

export const instant = false
export const metadata = { title: 'Staff queue' }

export default async function StaffPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams
  /* Someone sent to sign in first comes back to the record they asked for. */
  const wanted = cleanRef(one(sp.case))
  await requireStaff(wanted ? `/staff?case=${wanted}` : '/staff')
  const { cases, t, now, settings } = await load()

  const rawFilter = one(sp.filter)
  const filter = isQueueFilter(rawFilter) ? rawFilter : 'all'
  const q = one(sp.q).slice(0, 60)
  const sel = cases.find((c) => c.ref === wanted) ?? null
  const list = filterQueue(cases, filter, q, now)
  const keep = { filter: filter === 'all' ? '' : filter, q }

  /** A link back to this page with the filter and search kept, plus whatever is passed in. */
  const href = (extra: Record<string, string> = {}, hash = '') => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...keep, ...extra })) if (v) p.set(k, v)
    const query = p.toString()
    return `/staff${query ? `?${query}` : ''}${hash}`
  }

  const open = cases.filter((c) => !finished(c))
  const todo = open.filter((c) => !assessed(c))
  const care = open.filter((c) => c.stage === 'arranging' && c.service === 'Care at home')
  const hours = care.reduce((n, c) => n + (Number(c.hours) || 0), 0)
  const look = cases.filter((c) => flags(c, now).length)
  const owed = cases.reduce((n, c) => n + outItems(c, t).filter((i) => !i.done).length, 0)
  const pol = POLICIES[settings.policy]

  const done = doneCode(sp, now)
  const err = one(sp.err)
  const sent = Number(one(sp.n)) || 0
  const notice = done === 'batch' && sent ? `Check-in sent to ${people(sent)}. Pretend texts. No reply after a week means a phone call.` : STAFF_NOTICES[done]
  /* Errors that belong to a field are shown beside that field in the record. The rest are shown here. */
  const pageError = ['gone', 'closed', 'demo', 'note', 'moved', 'stale', 'already'].includes(err) ? STAFF_ERRORS[err] : ''

  return (
    <StaffShell t={t} active="queue" owed={owed}>
      <main className={sel ? 'staff has-case' : 'staff'} id="main" tabIndex={-1}>
        <h1 className="vh">Staff queue</h1>
        {notice ? <Notice>{notice}</Notice> : null}
        {pageError ? <Notice bad>{pageError}</Notice> : null}
        <div className="strip">
          <div>
            <b>{todo.length}</b>
            <span>waiting for an assessment</span>
          </div>
          <div>
            <b>{care.length}</b>
            <span>assessed, waiting for care at home</span>
          </div>
          <div>
            <b>{fmtHours(hours)}</b>
            <span>care hours a week not yet in place</span>
          </div>
          <Link className="look" href="/staff?filter=look" prefetch={false}>
            <b>{look.length}</b>
            <span>need a look</span>
          </Link>
        </div>
        <p className="hint">The first three are the counts Public Health Scotland publishes. Here they add themselves up from the queue.</p>

        <section className="rules" aria-labelledby="h-rules">
          <h2 id="h-rules">Rules in use</h2>
          <div className="seg" role="group" aria-label="Whose published eligibility rules to follow">
            <form action={setPolicy}>
              <Keep values={{ ...keep, ref: sel?.ref ?? '' }} />
              {POLICY_ORDER.map((key) => (
                <button key={key} type="submit" name="policy" value={key} aria-pressed={settings.policy === key}>
                  {POLICIES[key].name}
                </button>
              ))}
            </form>
          </div>
          <p className="hint">
            {pol.staff}
            {pol.caveat ? ` ${pol.caveat}` : ''} <a href={pol.sources[0][1]}>Source</a>
          </p>
        </section>

        <ListTools cases={cases} now={now} keep={keep} open={one(sp.tools) === '1'} />

        <div className="tools">
          {QUEUE_FILTERS.map(([id, label]) => (
            <Link key={id} className="chip" href={href({ filter: id === 'all' ? '' : id })} prefetch={false} aria-current={filter === id ? 'true' : undefined}>
              {label}
            </Link>
          ))}
          <form action="/staff" method="get" role="search">
            {keep.filter ? <input type="hidden" name="filter" value={keep.filter} /> : null}
            <input type="search" id="q-search" name="q" className="search" placeholder="Search name or reference" aria-label="Search name or reference" defaultValue={q} />
            <button type="submit" className="chip">
              Search
            </button>
          </form>
        </div>

        <div className={sel ? 'cols has-case' : 'cols'}>
          <div className="queue">
            <div className="qhead" aria-hidden="true">
              <span>Person</span>
              <span>Priority</span>
              <span>Stage</span>
              <span>Waiting</span>
            </div>
            {list.length ? (
              list.map((c) => <QueueRow key={c.ref} c={c} now={now} href={href({ case: c.ref }, '#record')} current={sel?.ref === c.ref} />)
            ) : (
              <p className="empty">Nobody matches. Clear the search or pick another filter.</p>
            )}
          </div>
          <div className="case" id="record" role="region" aria-label="Record">
            {sel ? (
              <CasePanel
                c={sel}
                cases={cases}
                t={t}
                now={now}
                settings={settings}
                keep={keep}
                backHref={href()}
                state={{ err, band: one(sp.band), risk: one(sp.risk), service: one(sp.service) }}
              />
            ) : (
              <p className="hint">Pick someone from the queue to open their record.</p>
            )}
          </div>
        </div>
      </main>
      <AutoRefresh />
    </StaffShell>
  )
}
