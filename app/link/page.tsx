import Link from 'next/link'
import { pullNew, setSystem } from '@/app/actions'
import { StaffShell } from '@/components/shell'
import { OutItemRow } from '@/components/staff'
import { Notice, type Search, doneCode } from '@/components/ui'
import { STATE_LABEL } from '@/content/standards'
import { AYRSHIRE, COMES_IN, GOES_BACK, GUARD_RAILS, HOW_IT_SHORTENS, LEVELS, SYSTEMS, SYSTEM_ORDER, type CheckState } from '@/content/systems'
import { requireStaff } from '@/lib/auth'
import { demoMode, load } from '@/lib/data'
import { fmtStamp, listNames } from '@/lib/format'
import { STAFF_NOTICES } from '@/lib/notices'
import { outItems } from '@/lib/rules'

export const instant = false
export const metadata = { title: 'Link to the case system' }

export default async function LinkPage({ searchParams }: { searchParams: Search }) {
  await requireStaff('/link')
  const sp = await searchParams
  const { cases, t, settings, now } = await load()
  const s = SYSTEMS[settings.system]
  const demo = demoMode()
  const all = cases.flatMap((c) => outItems(c, t).map((item) => ({ c, item })))
  const todo = all.filter((x) => !x.item.done).sort((a, b) => (a.item.at < b.item.at ? -1 : a.item.at > b.item.at ? 1 : 0))
  const recorded = all
    .filter((x) => x.item.done)
    .sort((a, b) => (a.item.doneAt < b.item.doneAt ? 1 : -1))
    .slice(0, 12)
  const pull = settings.lastPull
  const levels: [CheckState, string, string][] = [
    ['yes', 'Works now', `No change to ${s.name}. Staff keep it as the record and copy across what people say, using the list above. It needs nothing from IT or the supplier.`],
    ...s.levels,
  ]
  const notice = STAFF_NOTICES[doneCode(sp, now)]

  return (
    <StaffShell t={t} active="link" owed={todo.length}>
      <main className="std" id="main" tabIndex={-1}>
        <div className="stack">
          <h1 className="page-h">Link to the case system</h1>
          <p>
            Queueless sits beside the case system and never replaces it. It reads who is waiting, tells each person what is happening, and hands back what they say
            so it reaches the record.
          </p>
        </div>
        {notice ? <Notice>{notice}</Notice> : null}

        <section className="panel" aria-labelledby="h-sys">
          <h2 id="h-sys">Case system</h2>
          <div className="seg three" role="group" aria-label="Which case system to link to">
            <form action={setSystem}>
              {SYSTEM_ORDER.map((key) => (
                <button key={key} type="submit" name="system" value={key} aria-pressed={settings.system === key}>
                  {SYSTEMS[key].name}
                </button>
              ))}
            </form>
          </div>
          <p>
            <strong>{s.name}</strong>, from {s.by}. {s.about}
          </p>
          <ul className="srcs" role="list">
            {s.sources.map(([label, url]) => (
              <li key={url}>
                <a href={url}>{label}</a>
              </li>
            ))}
          </ul>
          <details id="ayr">
            <summary>What the three Ayrshire partnerships use</summary>
            <div className="stack">
              <p>They do not share one system, so the link is written once and given an adapter for each.</p>
              <ul className="ayr" role="list">
                {AYRSHIRE.map(([name, text, url, label]) => (
                  <li key={name}>
                    <strong>{name}.</strong> {text} <a href={url}>{label}</a>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        </section>

        <section className="panel" aria-labelledby="h-cross">
          <h2 id="h-cross">What crosses the link</h2>
          <div className="two">
            <div>
              <h3>In from {s.name}</h3>
              <ul className="plain gaplist">
                {COMES_IN(s.name).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Back to {s.name}</h3>
              <ul className="plain gaplist">
                {GOES_BACK.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="hint">Case notes, assessments, health records and finance stay in {s.name}. Queueless never sees them.</p>
        </section>

        <section className="panel" aria-labelledby="h-pull" id="pull">
          <h2 id="h-pull">Pull from {s.name}</h2>
          {demo ? (
            <p>
              In live use this runs by itself each morning. Here it is pretend: it brings in made-up people as if they were already waiting in {s.name}, and each
              one gets a first text.
            </p>
          ) : (
            <p>In live use this runs by itself each morning. Nothing is connected in this version, so there is nothing to pull yet.</p>
          )}
          {pull ? (
            <p className="note">
              Last pull, {fmtStamp(pull.at)}: {pull.names.length ? `${listNames(pull.names)} came in from ${pull.system}.` : `nothing new in ${pull.system}.`}
            </p>
          ) : null}
          <div className="rowgap">
            {demo ? (
              <form action={pullNew}>
                <button type="submit" className="btn">
                  Pull new requests
                </button>
              </form>
            ) : null}
            {pull?.names.length ? (
              <Link className="btn quiet" href="/staff" prefetch={false}>
                See them in the queue
              </Link>
            ) : null}
          </div>
        </section>

        <section className="panel" aria-labelledby="to-record">
          <h2 id="to-record">To record in {s.name}</h2>
          <p>
            {todo.length
              ? `${todo.length === 1 ? 'One thing a person told Queueless is' : `${todo.length} things people told Queueless are`} not in ${s.name} yet. Copy each into the record, then mark it. With write-back switched on, this list empties itself.`
              : 'Nothing is waiting. Everything people have told Queueless is marked as recorded.'}
          </p>
          {todo.length ? (
            <ul className="outlist" role="list" id="todo-list">
              {todo.map(({ c, item }) => (
                <OutItemRow key={`${c.ref}-${item.id}`} c={c} item={item} system={s.name} from="link" />
              ))}
            </ul>
          ) : null}
          {recorded.length ? (
            <details id="outdone">
              <summary>Marked as recorded ({recorded.length})</summary>
              <ul className="outlist" role="list">
                {recorded.map(({ c, item }) => (
                  <OutItemRow key={`${c.ref}-${item.id}`} c={c} item={item} system={s.name} from="link" />
                ))}
              </ul>
            </details>
          ) : null}
        </section>

        <section className="panel" aria-labelledby="h-lv">
          <h2 id="h-lv">How deep the link goes</h2>
          <p>Four steps. Each is useful without the next, and this version runs at the first.</p>
          <ol className="checks" role="list">
            {levels.map(([state, label, text], i) => (
              <li key={LEVELS[i]}>
                <span className={`status ${state}`}>{label || STATE_LABEL[state]}</span>
                <div>
                  <strong>
                    {i + 1}. {LEVELS[i]}
                  </strong>
                  {text}
                </div>
              </li>
            ))}
          </ol>
          <p className="hint">
            Every step past the first needs the partnership&apos;s data protection and IT security leads to agree it, and access to an API is the supplier&apos;s to
            grant.
          </p>
        </section>

        <section className="panel" aria-labelledby="h-how">
          <h2 id="h-how">How it is meant to shorten the list</h2>
          <ul className="plain gaplist">
            {HOW_IT_SHORTENS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="hint">
            None of this is measured yet. A Local Government Association review of inspection reports in England lists regular contact with people who are waiting,
            to check for change and re-prioritise, among the things good councils do. <a href="https://www.local.gov.uk/node/8277587">Read the review</a>
          </p>
        </section>

        <section className="panel" aria-labelledby="h-guard">
          <h2 id="h-guard">Rules the link never breaks</h2>
          <ul className="plain gaplist">
            {GUARD_RAILS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="hint">
            The duty to assess is in <a href="https://www.legislation.gov.uk/ukpga/1968/49/section/12A">section 12A of the Social Work (Scotland) Act 1968</a>.
          </p>
        </section>
      </main>
    </StaffShell>
  )
}
