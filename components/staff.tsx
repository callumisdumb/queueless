import Link from 'next/link'
import { changePriority, checkinDue, checkinOne, markItem, moveBack, moveOn, note, phoned, postUpdate, reopenCase, reviewChange, stopDecision } from '@/app/actions'
import { POLICIES } from '@/content/policies'
import { SYSTEMS } from '@/content/systems'
import { DAY, firstName, fmtDate, fmtDay, fmtStamp, isoToUkLocal, listNames, people, plural } from '@/lib/format'
import { STAFF_ERRORS } from '@/lib/notices'
import {
  BANDS,
  BAND_ORDER,
  CHECK_AFTER,
  FLAG_TEXT,
  SERVICES,
  STAGES,
  WORKERS,
  assessed,
  checkinSilent,
  finished,
  flags,
  flowRows,
  isBand,
  needsCheckin,
  notFunded,
  openChange,
  outItems,
  overTarget,
  prepLines,
  queueOrder,
  shortOk,
  stageIndex,
  stageOf,
  sysId,
  waitingDays,
} from '@/lib/rules'
import type { Case, OutItem, Settings } from '@/lib/types'
import type { T } from '@/lib/wording'
import { Keep } from './ui'

type KeepValues = Record<string, string>

/** One thing to copy into the case system, with the button that marks it as done. */
export function OutItemRow({ c, item, system, from, keep, brief = false }: { c: Case; item: OutItem; system: string; from: 'staff' | 'link'; keep?: KeepValues; brief?: boolean }) {
  const whose = (
    <span className="vh">
      {' '}
      for {c.name}, {item.kind.toLowerCase()}
    </span>
  )
  return (
    <li className={item.done ? 'out done' : 'out'}>
      <div className="out-top">
        <strong>
          {from === 'link' ? `${c.name}. ` : ''}
          {item.kind}
        </strong>
        <span className="hint">{fmtStamp(item.at)}</span>
      </div>
      {from === 'link' ? (
        <p className="hint">
          {c.ref}, {system} ID {sysId(c)}
        </p>
      ) : null}
      <p>{brief && item.id.startsWith('prep-') ? 'The answers shown above.' : item.text}</p>
      <div className="rowgap">
        <form action={markItem} className="rowgap">
          <Keep values={{ ...keep, ref: c.ref, item: item.id, from, undo: item.done ? '1' : '' }} />
          {item.done ? (
            <>
              <span className="hint">Marked as recorded {fmtStamp(item.doneAt)} </span>
              <button type="submit" className="linkish">
                Undo{whose}
              </button>
            </>
          ) : (
            <button type="submit" className="btn small">
              Mark as recorded{whose}
            </button>
          )}
        </form>
        {from === 'link' && !item.done ? (
          <Link className="btn quiet small" href={`/staff?case=${c.ref}#record`} prefetch={false}>
            Open record{whose}
          </Link>
        ) : null}
      </div>
    </li>
  )
}

/** The three list-shortening tools and the table of where people are waiting. */
export function ListTools({ cases, now, keep, open }: { cases: Case[]; now: number; keep: KeepValues; open: boolean }) {
  const due = cases.filter((c) => needsCheckin(c, now)).sort(queueOrder(now))
  const short = cases.filter(shortOk)
  const waiting = cases.filter((c) => !finished(c) && !assessed(c))
  const ready = waiting.filter((c) => c.prep).length
  const rows = flowRows(cases, now)
  const worst = rows.reduce<(typeof rows)[number] | null>((w, r) => (r.total > 0 && (!w || r.total > w.total) ? r : w), null)
  const shortHref = `/staff?filter=short${keep.q ? `&q=${encodeURIComponent(keep.q)}` : ''}`
  return (
    <details className="cut" id="cut" open={open}>
      <summary id="cut-sum">
        <h2>Shorten the list</h2>
        {due.length ? <span className="flagtag">{due.length} due a check-in</span> : null}
        <span className="hint">
          {due.length ? '' : 'Nobody is due a check-in. '}
          {short.length} can come at short notice. {ready} of {waiting.length} have sent get-ready answers.
        </span>
      </summary>
      <div className="cut-body">
        <div className="cut-grid">
          <div className="cut-item">
            <b>{due.length}</b>
            <span>
              {due.length === 1 ? 'person has' : 'people have'} waited {CHECK_AFTER / 7} weeks or more with no check-in
            </span>
            {due.length ? (
              <details className="confirm">
                <summary>{due.length === 1 ? 'Send a check-in' : 'Send check-ins'}</summary>
                <form action={checkinDue} className="stack">
                  <Keep values={keep} />
                  <p className="hint">This texts {listNames(due.map((c) => c.name))}.</p>
                  <div className="rowgap">
                    <button type="submit" className="btn small">
                      Send now
                    </button>
                  </div>
                </form>
              </details>
            ) : null}
          </div>
          <div className="cut-item">
            <b>{short.length}</b>
            <span>can take a visit at short notice if a time comes free</span>
            {short.length ? (
              <Link className="btn quiet small" href={shortHref} prefetch={false}>
                Show them
              </Link>
            ) : null}
          </div>
          <div className="cut-item">
            <b>{ready}</b>
            <span>of the {waiting.length} waiting for an assessment have sent get-ready answers</span>
          </div>
        </div>
        <details id="flow">
          <summary>Where the wait is</summary>
          <table className="flow">
            <caption className="vh">People at each step and how many days they have been there</caption>
            <thead>
              <tr>
                <th scope="col">Step</th>
                <th scope="col">People</th>
                <th scope="col">Typical days here</th>
                <th scope="col">Longest</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <th scope="row">
                    {r.label}
                    {worst?.id === r.id ? <span className="flagtag">Most of the waiting</span> : null}
                  </th>
                  <td>{r.people}</td>
                  <td>{r.people ? r.typical : ''}</td>
                  <td>{r.people ? r.longest : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <p className="hint">A check-in never closes a request. No reply means a phone call, and a worker confirms every closure by phone.</p>
      </div>
    </details>
  )
}

export function QueueRow({ c, now, href, current }: { c: Case; now: number; href: string; current: boolean }) {
  const f = flags(c, now)
  return (
    <Link className={f.length ? 'qrow flag' : 'qrow'} href={href} prefetch={false} aria-current={current ? 'true' : undefined} data-ref={c.ref}>
      <span className="qwho">
        <span className="qname">
          {c.name}
          {f.map((k) => (
            <span key={k} className="flagtag">
              {FLAG_TEXT[k]}
            </span>
          ))}
        </span>
        <span className="qref">
          {c.ref}, {c.area}
        </span>
      </span>
      <span className={`band ${c.band}`}>{BANDS[c.band].label}</span>
      <span className="qstage">{c.closed ? (notFunded(c) ? 'Assessed, not funded' : 'Closed') : stageOf(c).staff}</span>
      <span className="qwait">
        {plural(waitingDays(c, now), 'day')}
        {overTarget(c, now) ? <small>past target</small> : null}
      </span>
    </Link>
  )
}

interface PanelProps {
  c: Case
  cases: Case[]
  t: T
  now: number
  settings: Settings
  keep: KeepValues
  backHref: string
  /** Anything the last form sent back: which field was wrong and what had been chosen. */
  state: { err: string; band: string; risk: string; service: string }
}

/** One person's record: what needs a look, what to copy across, and every change a worker can make. */
export function CasePanel({ c, cases, t, now, settings, keep, backHref, state }: PanelProps) {
  const first = firstName(c.name)
  const idx = stageIndex(c.stage)
  const next = c.closed ? null : STAGES[idx + 1]
  const prev = c.closed ? null : STAGES[idx - 1]
  const change = openChange(c)
  const late = overTarget(c, now)
  const ci = c.checkin
  const pol = POLICIES[settings.policy]
  const system = SYSTEMS[settings.system].name
  const k = { ...keep, ref: c.ref }
  const items = outItems(c, t)
  const todo = items.filter((i) => !i.done)
  const prep = prepLines(c.prep, t)
  const err = (codes: string[], id: string) =>
    codes.includes(state.err) ? (
      <p className="err" id={id} role="alert">
        {STAFF_ERRORS[state.err]}
      </p>
    ) : null

  const frees = !!change && !c.closed && c.stage === 'booked' && change.types.includes('appointment')
  const takers = frees ? cases.filter((x) => x.ref !== c.ref && shortOk(x)).length : 0

  let checkinLine = 'No check-in sent yet.'
  if (ci?.sentAt) {
    const said = { still: 'still needs it', changed: 'something has changed', stop: 'may not need it now', phoned: 'phoned, still needs it', '': '' }[ci.reply]
    checkinLine = said ? `Sent ${fmtDay(ci.sentAt)}. Answer on ${fmtDay(ci.repliedAt || ci.sentAt)}: ${said}.` : `Sent ${fmtDay(ci.sentAt)}. No reply yet.`
  }
  const outcome = c.outcome
  const outcomeLine = outcome ? (
    <p>
      Assessed risk: <strong>{BANDS[outcome.risk].label}</strong>. {outcome.eligible ? 'Eligible' : 'Not eligible'} for funded support under{' '}
      {POLICIES[outcome.policy]?.name ?? 'the'} rules ({outcome.funded}), decided {fmtDay(outcome.at)}.
    </p>
  ) : null
  const risk = isBand(state.risk) ? state.risk : c.band
  const tomorrow = `${isoToUkLocal(now + DAY).slice(0, 10)}T10:30`

  return (
    <>
      <Link className="btn quiet small back" href={backHref} prefetch={false}>
        Back to the queue
      </Link>
      <div className="stack">
        <h2 id="h-case">{c.name}</h2>
        <p>
          {c.ref}, age {c.age}, {c.area}
          <br />
          Phone {c.phone}
          <br />
          {system} ID {sysId(c)}
        </p>
        <p>
          {c.need}. Raised by: {c.source}, {fmtDay(c.receivedAt)}.
        </p>
        <Link className="btn quiet small" href={`/t/${c.ref}`} prefetch={false}>
          See what {first} sees
        </Link>
      </div>

      {change ? (
        <section className="lookbox">
          <h3>Change reported</h3>
          <p>
            <strong>{t(`change.by.${change.by}`)}</strong>, {fmtStamp(change.at)}
          </p>
          {change.types.length ? (
            <ul className="plain">
              {change.types.map((type) => (
                <li key={type}>{t(`change.type.${type}`)}</li>
              ))}
            </ul>
          ) : null}
          {change.text ? <blockquote>{change.text}</blockquote> : null}
          {frees ? (
            <>
              <p className="note">
                If the visit on {fmtDate(c.appointment)} is cancelled, that time is free.{' '}
                {takers ? `${people(takers)} can take a visit at short notice.` : 'Nobody has said they can take a visit at short notice yet.'}
              </p>
              {takers ? (
                <Link className="btn quiet small" href="/staff?filter=short" prefetch={false}>
                  Show who can take it
                </Link>
              ) : null}
            </>
          ) : null}
          <form action={reviewChange} className="stack">
            <Keep values={{ ...k, change: change.id }} />
            {c.closed ? null : (
              <label className="field" htmlFor="s-rev-band">
                Priority after reading this
                <select id="s-rev-band" name="band" defaultValue={c.band}>
                  {BAND_ORDER.map((b) => (
                    <option key={b} value={b}>
                      {BANDS[b].label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="field" htmlFor="s-rev-reply">
              Reply to {first}, who will see it
              <textarea id="s-rev-reply" name="reply" maxLength={400} placeholder="Thanks for telling us. We have read your update and will phone this week." />
            </label>
            <div className="rowgap">
              <button type="submit" className="btn small">
                Save review
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {!c.closed && c.stop?.status === 'new' ? (
        <section className="lookbox">
          <h3>{first} may not need this now</h3>
          <p>
            Said so on {fmtStamp(c.stop.at)}. Phone {c.phone} to check before anything closes.
          </p>
          <form action={stopDecision} className="rowgap">
            <Keep values={k} />
            <button type="submit" name="decision" value="close" className="btn small">
              Confirmed by phone, close it
            </button>
            <button type="submit" name="decision" value="keep" className="btn quiet small">
              Still needed, keep open
            </button>
          </form>
        </section>
      ) : null}

      {checkinSilent(c, now) && ci ? (
        <section className="lookbox">
          <h3>No reply to the check-in</h3>
          <p>
            Sent {fmtDay(ci.sentAt)}. Silence never closes a request. Phone {c.phone}.
          </p>
          <form action={phoned} className="rowgap">
            <Keep values={k} />
            <button type="submit" className="btn small">
              Phoned, still needs it
            </button>
          </form>
        </section>
      ) : null}

      {prep.length && c.prep ? (
        <section>
          <h3>Get-ready answers</h3>
          <p className="hint">
            Sent by {first} on {fmtStamp(c.prep.at)}, before the visit.
          </p>
          <dl className="kv">
            {prep.map(([label, value]) => (
              <div key={label} className="kv-row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {items.length ? (
        <section>
          <h3 id="to-record">To record in {system}</h3>
          {todo.length ? (
            <ul className="outlist" role="list">
              {todo.map((item) => (
                <OutItemRow key={item.id} c={c} item={item} system={system} from="staff" keep={keep} brief />
              ))}
            </ul>
          ) : (
            <p className="hint">Everything {first} has told Queueless is marked as recorded.</p>
          )}
        </section>
      ) : null}

      {c.closed ? (
        <section>
          <h3>Closed {fmtDay(c.closed.at)}</h3>
          <p>{c.closed.reason}</p>
          {outcomeLine}
          {c.advice ? <p>Advice given: {c.advice}</p> : null}
          <form action={reopenCase} className="rowgap">
            <Keep values={k} />
            <button type="submit" className="btn quiet small">
              {notFunded(c) ? 'Reopen for a new assessment' : 'Reopen this request'}
            </button>
          </form>
        </section>
      ) : (
        <>
          <section>
            <h3>Priority while waiting</h3>
            <p>
              <span className={`band ${c.band}`}>{BANDS[c.band].label}</span>
            </p>
            <p className="hint">
              Set when the request is checked. Example target: assessed within {plural(BANDS[c.band].days, 'day')} of asking.
              {late ? ' This one is past target.' : ''}
            </p>
            <details id="band-form" open={['why', 'same'].includes(state.err)}>
              <summary>Change the priority</summary>
              <form action={changePriority} className="stack">
                <Keep values={k} />
                <label className="field" htmlFor="s-band">
                  New priority
                  <select id="s-band" name="band" defaultValue={isBand(state.band) ? state.band : c.band}>
                    {BAND_ORDER.map((b) => (
                      <option key={b} value={b}>
                        {BANDS[b].label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field" htmlFor="s-band-why">
                  Why is it changing?
                  <input
                    type="text"
                    id="s-band-why"
                    name="why"
                    maxLength={200}
                    required
                    aria-invalid={['why', 'same'].includes(state.err) ? true : undefined}
                    aria-describedby={['why', 'same'].includes(state.err) ? 'e-band' : undefined}
                  />
                </label>
                {err(['why', 'same'], 'e-band')}
                <div className="rowgap">
                  <button type="submit" className="btn small">
                    Change priority
                  </button>
                </div>
              </form>
            </details>
          </section>

          <section>
            <h3>Stage</h3>
            <p>
              <strong>{stageOf(c).staff}</strong>
              {c.stageAt[c.stage] ? ` since ${fmtDay(c.stageAt[c.stage])}` : ''}, {plural(waitingDays(c, now), 'day')} after asking.
            </p>
            {outcomeLine}
            {next ? (
              <form action={moveOn} className="stack outcome">
                <Keep values={{ ...k, from: c.stage }} />
                {next.id === 'assigned' || next.id === 'booked' ? (
                  <label className="field" htmlFor="s-assessor">
                    Assessor
                    <select id="s-assessor" name="assessor" defaultValue={c.assessor || WORKERS[0]}>
                      {WORKERS.map((w) => (
                        <option key={w}>{w}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {next.id === 'booked' ? (
                  <label className="field" htmlFor="s-when">
                    Visit date and time
                    <input
                      type="datetime-local"
                      id="s-when"
                      name="when"
                      required
                      defaultValue={tomorrow}
                      aria-invalid={state.err === 'when' ? true : undefined}
                      aria-describedby={state.err === 'when' ? 'e-stage' : undefined}
                    />
                  </label>
                ) : null}
                {next.id === 'arranging' ? (
                  <>
                    <label className="field" htmlFor="s-risk">
                      Assessed risk
                      <select id="s-risk" name="risk" defaultValue={risk}>
                        {BAND_ORDER.map((b) => (
                          <option key={b} value={b} data-ok={pol.funded.includes(b) ? '1' : '0'}>
                            {BANDS[b].label}
                            {pol.funded.includes(b) ? '' : ', not funded under these rules'}
                          </option>
                        ))}
                      </select>
                    </label>
                    <p className="hint">
                      {pol.name} rules fund {pol.fundedText}.
                    </p>
                    <div className="if-ok">
                      <label className="field" htmlFor="s-service">
                        Support agreed
                        <select id="s-service" name="service" defaultValue={SERVICES.includes(state.service) ? state.service : c.service || SERVICES[0]}>
                          {SERVICES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field" htmlFor="s-hours">
                        Hours a week, for care at home
                        <input
                          type="number"
                          id="s-hours"
                          name="hours"
                          min={0}
                          max={168}
                          step={0.5}
                          inputMode="decimal"
                          defaultValue={c.hours || ''}
                          aria-invalid={state.err === 'hours' ? true : undefined}
                          aria-describedby={state.err === 'hours' ? 'e-stage' : undefined}
                        />
                      </label>
                    </div>
                    <div className="if-not">
                      <p className="note">
                        A risk below that line closes the request with advice and other support.
                        {pol.moderateNote ? ' Moderate risk may still get short-term help under these rules.' : ''}
                      </p>
                      <label className="field" htmlFor="s-advice">
                        Advice and other support given. {first} will see this
                        <textarea id="s-advice" name="advice" maxLength={400} />
                      </label>
                    </div>
                  </>
                ) : null}
                {err(['when', 'hours'], 'e-stage')}
                <div className="rowgap">
                  <button type="submit" className="btn small">
                    {next.id === 'arranging' ? 'Record the outcome' : `Move to: ${next.staff}`}
                  </button>
                </div>
              </form>
            ) : null}
            {prev ? (
              <form action={moveBack} className="rowgap">
                <Keep values={{ ...k, from: c.stage }} />
                <button type="submit" className="btn quiet small">
                  Step back to: {prev.staff}
                </button>
              </form>
            ) : null}
            <p className="hint">In live use the stage and priority come from {system}. Here you move them by hand.</p>
          </section>

          <section>
            <h3>Update for {first}</h3>
            <form action={postUpdate} className="stack">
              <Keep values={k} />
              <label className="field" htmlFor="s-msg">
                <span className="vh">Update text</span>
                <textarea
                  id="s-msg"
                  name="message"
                  maxLength={400}
                  required
                  placeholder="Shows in the tracker and goes out as a text."
                  aria-invalid={state.err === 'msg' ? true : undefined}
                  aria-describedby={state.err === 'msg' ? 'e-msg' : undefined}
                />
              </label>
              {err(['msg'], 'e-msg')}
              <div className="rowgap">
                <button type="submit" className="btn small">
                  Post update
                </button>
              </div>
            </form>
          </section>

          <section>
            <h3>Check-in</h3>
            <p>{checkinLine}</p>
            <form action={checkinOne} className="rowgap">
              <Keep values={k} />
              <button type="submit" className="btn quiet small">
                Send a check-in text
              </button>
            </form>
          </section>
        </>
      )}

      <section>
        <h3>Staff note</h3>
        <form action={note} className="stack">
          <Keep values={k} />
          <label className="field" htmlFor="s-note">
            <span className="vh">Staff note</span>
            <input type="text" id="s-note" name="note" maxLength={300} required placeholder="Only staff see this." />
          </label>
          <div className="rowgap">
            <button type="submit" className="btn quiet small">
              Add note
            </button>
          </div>
        </form>
      </section>

      <section>
        <h3>History</h3>
        <ul className="hist" role="list">
          {c.log.slice(0, 14).map((e, i) => (
            <li key={`${e.at}-${i}`}>
              <time dateTime={e.at}>
                {fmtStamp(e.at)}, {e.who}
              </time>
              {e.text}
              {e.pub ? <span className="seen">person sees this</span> : null}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
