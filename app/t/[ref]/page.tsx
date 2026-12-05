import Link from 'next/link'
import { answerCheckin } from '@/app/actions'
import { AutoRefresh } from '@/components/client'
import { Missing } from '@/components/missing'
import { PublicShell } from '@/components/shell'
import { Notice, type Search, Words, doneCode } from '@/components/ui'
import { loadOne } from '@/lib/data'
import { firstName, fmtDay, fmtStamp, plural } from '@/lib/format'
import { ticketCopy } from '@/lib/person'
import { STAGES, assessed, checkinOpen, cleanRef, finished, notFunded, openChange, stageIndex, waitingDays } from '@/lib/rules'
import type { WordKey } from '@/lib/wording'

export const instant = false
export const metadata = { title: 'Your request' }

const DONE: Record<string, WordKey> = { checkin: 'done.checkin', stop: 'done.stop', change: 'done.change', prep: 'done.prep' }

export default async function Tracker({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Search }) {
  const ref = cleanRef((await params).ref)
  const sp = await searchParams
  const { c, t, now } = await loadOne(ref)
  if (!c) return <Missing t={t} />

  const first = firstName(c.name)
  const copy = ticketCopy(c, t, now)
  const idx = stageIndex(c.stage)
  const done = finished(c)
  const base = `/t/${c.ref}`
  const steps = notFunded(c)
    ? [...STAGES.slice(0, 4).map((s) => ({ id: s.id, name: t(`stage.${s.id}`) })), { id: 'arranging' as const, name: t('stage.notFunded') }]
    : STAGES.map((s) => ({ id: s.id, name: t(`stage.${s.id}`) }))
  const change = openChange(c)
  const updates = c.log.filter((e) => e.pub).slice(0, 6)
  const canPrep = !c.closed && !assessed(c)
  const booked = !c.closed && c.stage === 'booked'
  const doneKey = DONE[doneCode(sp, now)]
  const phone = t('team.phone')

  return (
    <PublicShell t={t} words="ticket">
      <main className="person" id="main" tabIndex={-1}>
        {doneKey ? <Notice>{t(doneKey)}</Notice> : null}
        <article className="ticket" aria-labelledby="h-track">
          <div className="ticket-main">
            <p className="ticket-hello">{t('ticket.hello', { first, need: c.need })}</p>
            <h1 id="h-track">{copy.title}</h1>
            <p>{copy.body}</p>
            <p className="ticket-next">{copy.next}</p>
          </div>
          <div className="ticket-stub">
            <div>
              {t('ticket.reference')}
              <b>{c.ref}</b>
            </div>
            <div>
              {t('ticket.asked')}
              <b>{fmtDay(c.receivedAt)}</b>
            </div>
            <div>
              {done ? t('ticket.total') : t('ticket.soFar')}
              <b>{plural(waitingDays(c, now), 'day')}</b>
            </div>
          </div>
        </article>
        <p className="stamp">{t('ticket.updated', { when: fmtStamp(c.updatedAt || c.receivedAt) })}</p>

        {checkinOpen(c) ? (
          <section className="checkin" aria-labelledby="h-ci">
            <h2 id="h-ci">{t('checkin.title')}</h2>
            <div className="stack">
              <form action={answerCheckin} className="stack">
                <input type="hidden" name="ref" value={c.ref} />
                <button type="submit" className="btn">
                  {t('checkin.yes')}
                </button>
              </form>
              <Link className="btn quiet" href={`${base}/change`} prefetch={false}>
                {t('checkin.changed')}
              </Link>
              <Link className="btn quiet" href={`${base}/stop`} prefetch={false}>
                {t('checkin.stop')}
              </Link>
            </div>
          </section>
        ) : null}

        {change ? <p className="note">{t('note.changeSent', { when: fmtStamp(change.at) })}</p> : null}
        {!c.closed && c.stop?.status === 'new' ? <p className="note">{t('note.stopSent')}</p> : null}

        <section className="stack" aria-labelledby="h-route">
          <h2 className="vh" id="h-route">
            {t('steps.title')}
          </h2>
          <ol className="route" role="list">
            {steps.map((s, i) => {
              const state = done ? (i <= idx ? 'done' : 'todo') : i < idx ? 'done' : i === idx ? 'here' : 'todo'
              const when = state !== 'todo' && c.stageAt[s.id] ? fmtDay(c.stageAt[s.id]) : ''
              return (
                <li key={s.id} className={`stop ${state}`}>
                  <span className="dot" aria-hidden="true">
                    {state === 'done' ? '✓' : i + 1}
                  </span>
                  <span className="stop-name">
                    {s.name}
                    {state === 'here' ? <em className="here-tag">{t('steps.here')}</em> : null}
                    <span className="vh"> ({t(state === 'done' ? 'steps.done' : state === 'here' ? 'steps.current' : 'steps.todo')})</span>
                  </span>
                  <span className="stop-when">{when}</span>
                </li>
              )
            })}
          </ol>
        </section>

        {canPrep ? (
          <section className="panel stack" aria-labelledby="h-prep">
            <h2 id="h-prep">{c.prep ? t('ready.done.title') : t('ready.card.title')}</h2>
            <p>{c.prep ? t('ready.done.body', { when: fmtStamp(c.prep.at), assessor: c.assessor || 'Your assessor' }) : t('ready.card.body')}</p>
            <Link className="btn quiet" href={`${base}/ready`} prefetch={false}>
              {c.prep ? t('ready.done.button') : t('ready.card.button')}
            </Link>
          </section>
        ) : null}

        <div className="stack">
          {booked ? (
            <Link className="btn" href={`${base}/change?pre=appointment`} prefetch={false}>
              {t('actions.cantMake')}
            </Link>
          ) : null}
          <Link className={booked ? 'btn quiet' : 'btn'} href={`${base}/change`} prefetch={false}>
            {t('actions.change')}
          </Link>
          {done ? null : (
            <Link className="btn quiet" href={`${base}/stop`} prefetch={false}>
              {t('actions.stop')}
            </Link>
          )}
        </div>

        {updates.length ? (
          <section className="panel stack" aria-labelledby="h-upd">
            <h2 id="h-upd">{t('updates.title')}</h2>
            <ul className="updates" role="list">
              {updates.map((e, i) => (
                <li key={`${e.at}-${i}`}>
                  <time dateTime={e.at}>{fmtStamp(e.at)}</time>
                  {e.ptext || e.text}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="panel stack" aria-labelledby="h-call">
          <h2 id="h-call">{t('call.title')}</h2>
          <p>
            <strong>{t('team.name')}</strong>
            <br />
            {phone}
            <br />
            {t('team.hours')}
          </p>
          <p className="urgent">{t('urgent')}</p>
        </section>

        {done ? null : (
          <details className="panel" id="waithelp">
            <summary>{t('help.title')}</summary>
            <div className="stack">
              <p>{t('help.intro')}</p>
              <ul className="plain gaplist">
                <li>
                  <Words text={t('help.alarm', { phone })} />
                </li>
                <li>
                  <Words text={t('help.equipment')} />
                </li>
                <li>
                  <Words text={t('help.carer')} />
                </li>
                <li>
                  <Words text={t('help.cis')} />
                </li>
              </ul>
            </div>
          </details>
        )}

        <section className="panel stack" aria-labelledby="h-dis">
          <h2 id="h-dis">{t('disagree.title')}</h2>
          <p>
            <Words text={t('disagree.body')} />
          </p>
        </section>

        {c.texts.length ? (
          <details className="panel" id="texts">
            <summary>{t('texts.title', { count: c.texts.length })}</summary>
            <div className="stack">
              {[...c.texts].reverse().map((m, i) => (
                <p key={`${m.at}-${i}`} className="sms">
                  {m.body}
                  <time dateTime={m.at}>{fmtStamp(m.at)}</time>
                </p>
              ))}
            </div>
          </details>
        ) : null}

        <Link className="linkish" href="/" prefetch={false}>
          {t('notMe', { first })}
        </Link>
      </main>
      <AutoRefresh />
    </PublicShell>
  )
}
