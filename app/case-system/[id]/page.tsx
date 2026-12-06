import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  csAskAction,
  csAssessedAction,
  csAssignAction,
  csBackAction,
  csBookAction,
  csCheckAction,
  csCloseAction,
  csReadAction,
  csReopenAction,
  csReplyAction,
} from '@/app/actions/case-system'
import { Fresh } from '@/components/client'
import { BackLink, Button, ErrorSummary, NotificationBanner, Radios, SummaryList, Tag } from '@/components/govuk'
import { CaseSystemShell } from '@/components/shell'
import { WORKERS } from '@/content/demo'
import { requireStaff } from '@/lib/auth'
import { CLOSE_LABELS, STAGE_LABELS } from '@/lib/case-system/actions'
import { MESSAGE_TITLES } from '@/lib/case-system/adapter'
import { getPerson } from '@/lib/case-system/store'
import { clockTime, dayDate, isoToUkLocal, longDate } from '@/lib/dates'
import { readFlash } from '@/lib/flash'
import { type Search, recent, setup } from '@/lib/page'
import { showRef } from '@/lib/refs'
import { demoMode } from '@/lib/service'
import { getRecord } from '@/lib/store'
import { CLOSE_REASONS, type StatusRecord } from '@/lib/types'

export const instant = false

type Params = Promise<{ id: string }>

export async function generateMetadata({ params }: { params: Params }) {
  const { id } = await params
  return { title: `Person ${id.slice(0, 12)} - Demo case system` }
}

const DONE: Record<string, string> = {
  checked: 'Request checked. It is now on the waiting list.',
  assigned: 'Worker assigned.',
  booked: 'Assessment booked.',
  assessed: 'Assessment marked as done.',
  asked: 'Question sent: does the person still need an assessment?',
  replied: 'Answer recorded.',
  closed: 'Request closed.',
  reopened: 'Request opened again.',
  'moved-back': 'Moved back a stage.',
  added: 'Made-up referral added.',
}

/** The Queueless record, laid out field by field, to show how little leaves the case system. */
function Copied({ rec }: { rec: StatusRecord | null }) {
  if (!rec) return <p className="govuk-body">Queueless has no record for this request.</p>
  const rows = [
    { key: 'ref', value: rec.ref },
    { key: 'dobCheck', value: <span className="app-word__key">{`${rec.dobCheck.slice(0, 16)}...`}</span> },
    { key: 'receivedOn', value: rec.receivedOn },
    { key: 'stage', value: rec.stage },
    {
      key: 'stageOn',
      value: Object.entries(rec.stageOn)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', '),
    },
    { key: 'visit', value: rec.visit ? `${rec.visit.at}, ${rec.visit.kind}` : 'none' },
    { key: 'checkin', value: rec.checkin ? `asked ${rec.checkin.askedOn}, due ${rec.checkin.dueOn}` : 'none' },
    { key: 'closed', value: rec.closed ? `${rec.closed.on}, ${rec.closed.reason}` : 'no' },
    { key: 'updatedOn', value: rec.updatedOn },
    { key: 'sent', value: rec.sent.length ? rec.sent.map((n) => `${n.kind} on ${n.at.slice(0, 10)}`).join(', ') : 'none' },
  ]
  return <SummaryList rows={rows.map((r) => ({ key: <code>{r.key}</code>, value: r.value }))} />
}

export default async function CasePersonPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  if (!demoMode()) notFound()
  const { id } = await params
  await requireStaff(`/case-system/${id}`)
  const { now } = await setup()
  const sp = await searchParams
  const p = getPerson(id)
  if (!p) notFound()
  const rec = getRecord(p.ref)
  const flash = await readFlash('cs-book')
  const done = DONE[recent(sp, now, 'done')]
  const open = !p.closed
  const hidden = <input type="hidden" name="id" value={p.id} />
  const [y, m, d] = p.dob.split('-').map(Number)
  const unanswered = p.checkin && !p.checkin.reply

  return (
    <CaseSystemShell back={<BackLink href="/case-system">All people</BackLink>}>
      <Fresh>
        {done ? (
          <NotificationBanner title="Success" success>
            <h3 className="govuk-notification-banner__heading">{done}</h3>
            <p className="govuk-body">
              <Link className="govuk-notification-banner__link" href="/check" prefetch={false}>
                See what {p.name.split(' ')[0]} would see
              </Link>{' '}
              using reference {showRef(p.ref)} and date of birth {d} {m} {y}.
            </p>
          </NotificationBanner>
        ) : null}
        <ErrorSummary title="There is a problem" errors={flash?.errors ?? []} />
        <span className="govuk-caption-l">{p.id}</span>
        <h1 className="govuk-heading-l">{p.name}</h1>

        <div className="govuk-grid-row">
          <div className="govuk-grid-column-one-half">
            <div className="app-cs-held">
              <h2 className="govuk-heading-m">Held in the case system</h2>
              <SummaryList
                rows={[
                  { key: 'Date of birth', value: longDate(p.dob) },
                  { key: 'Phone', value: p.phone },
                  { key: 'Texts', value: p.textsOk ? 'Agreed to texts' : 'No texts. Letters only' },
                  { key: 'Address', value: p.address },
                  { key: 'Why they need help', value: p.need },
                  { key: 'Referred by', value: p.referredBy },
                  { key: 'Priority', value: p.priority },
                  { key: 'Worker', value: p.worker || 'Not assigned' },
                  { key: 'Stage', value: p.closed ? `Closed: ${CLOSE_LABELS[p.closed.reason].toLowerCase()}` : STAGE_LABELS[p.stage] },
                  { key: 'Assessment', value: p.visit ? `${dayDate(p.visit.at)} at ${clockTime(p.visit.at)}, ${p.visit.kind}` : 'Not booked' },
                  {
                    key: 'Still needed?',
                    value: p.checkin
                      ? p.checkin.reply
                        ? `Answered ${p.checkin.reply === 'unsure' ? 'not sure' : p.checkin.reply} on ${longDate(p.checkin.repliedOn!)}, ${p.checkin.by === 'phone' ? 'by phone' : 'online'}`
                        : `Asked on ${longDate(p.checkin.askedOn)}, answer by ${longDate(p.checkin.dueOn)}`
                      : 'Not asked',
                  },
                ]}
              />
            </div>
          </div>
          <div className="govuk-grid-column-one-half">
            <div className="app-cs-sent">
              <h2 className="govuk-heading-m">Copied to Queueless</h2>
              <p className="govuk-body-s">This is the whole of what Queueless holds about this request.</p>
              <Copied rec={rec} />
            </div>
          </div>
        </div>

        <h2 className="govuk-heading-m govuk-!-margin-top-6">Move the request on</h2>
        {!open ? (
          <form action={csReopenAction}>
            {hidden}
            <Button secondary>Open the request again</Button>
          </form>
        ) : null}
        {open && p.stage === 'received' ? (
          <form action={csCheckAction}>
            {hidden}
            <Button>Check the request and add it to the waiting list</Button>
          </form>
        ) : null}
        {open && p.stage === 'waiting' ? (
          <form action={csAssignAction}>
            {hidden}
            <div className="govuk-form-group">
              <label className="govuk-label govuk-label--s" htmlFor="worker">
                Assign to a worker
              </label>
              <select className="govuk-select" id="worker" name="worker" defaultValue={WORKERS[0]}>
                {WORKERS.map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </select>
            </div>
            <Button>Assign</Button>
          </form>
        ) : null}
        {open && (p.stage === 'allocated' || p.stage === 'booked') ? (
          <form action={csBookAction} noValidate id="book">
            {hidden}
            <div className={`govuk-form-group${flash?.errors.some((e) => e.field === 'when') ? ' govuk-form-group--error' : ''}`}>
              <label className="govuk-label govuk-label--s" htmlFor="when">
                {p.stage === 'booked' ? 'Change the assessment date and time' : 'Book the assessment'}
              </label>
              {flash?.errors.find((e) => e.field === 'when') ? (
                <p className="govuk-error-message">
                  <span className="govuk-visually-hidden">Error:</span> {flash.errors.find((e) => e.field === 'when')!.text}
                </p>
              ) : null}
              <input
                className="govuk-input govuk-input--width-20"
                type="datetime-local"
                id="when"
                name="when"
                defaultValue={flash?.values.when || (p.visit ? isoToUkLocal(p.visit.at) : isoToUkLocal(now + 5 * 86_400_000).slice(0, 11) + '14:00')}
              />
            </div>
            <Radios
              id="kind"
              legend="How will it happen?"
              size="s"
              inline
              value={flash?.values.kind || p.visit?.kind || 'home'}
              error={flash?.errors.find((e) => e.field === 'kind')?.text}
              errorPrefix="Error:"
              items={[
                { value: 'home', label: 'At home' },
                { value: 'phone', label: 'By phone' },
                { value: 'video', label: 'By video call' },
              ]}
            />
            <Button>{p.stage === 'booked' ? 'Change the booking' : 'Book'}</Button>
          </form>
        ) : null}
        {open && p.stage === 'booked' ? (
          <form action={csAssessedAction}>
            {hidden}
            <Button secondary>Mark the assessment as done</Button>
          </form>
        ) : null}

        {open && p.stage === 'waiting' && !unanswered ? (
          <>
            <h2 className="govuk-heading-m">Check they still need an assessment</h2>
            <form action={csAskAction}>
              {hidden}
              <p className="govuk-body">Queueless will show the question and, if they agreed to texts, send a text. They have 14 days to answer.</p>
              <Button secondary>Ask if they still need an assessment</Button>
            </form>
          </>
        ) : null}
        {open && unanswered ? (
          <>
            <h2 className="govuk-heading-m">Record an answer taken by phone</h2>
            <form action={csReplyAction}>
              {hidden}
              <div className="govuk-button-group">
                <Button secondary name="reply" value="yes">
                  Still needs one
                </Button>
                <Button secondary name="reply" value="no">
                  No longer needs one
                </Button>
                <Button secondary name="reply" value="unsure">
                  Not sure
                </Button>
              </div>
            </form>
          </>
        ) : null}

        {open ? (
          <>
            <h2 className="govuk-heading-m">Close the request</h2>
            <form action={csCloseAction}>
              {hidden}
              <div className="govuk-form-group">
                <label className="govuk-label govuk-label--s" htmlFor="reason">
                  Reason
                </label>
                <select className="govuk-select" id="reason" name="reason" defaultValue={p.stage === 'assessed' ? 'assessed' : 'not-needed'}>
                  {CLOSE_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {CLOSE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <Button warning>Close the request</Button>
            </form>
            {p.stage !== 'received' ? (
              <form action={csBackAction}>
                {hidden}
                <Button secondary>Move back a stage (demo only)</Button>
              </form>
            ) : null}
          </>
        ) : null}

        <h2 className="govuk-heading-m" id="messages">
          Messages from Queueless
        </h2>
        {p.inbox.length === 0 ? <p className="govuk-body">None.</p> : null}
        {p.inbox.map((msg) => (
          <div className="app-word" key={msg.id}>
            <h3 className="govuk-heading-s govuk-!-margin-bottom-1">
              {MESSAGE_TITLES[msg.kind]} {msg.read ? null : <Tag colour="red">New</Tag>}
            </h3>
            <p className="govuk-body-s">
              {longDate(msg.at)} at {clockTime(msg.at)}
              {msg.phoneBack === true ? '. Wants a phone call' : msg.phoneBack === false ? '. Does not need a phone call' : ''}
            </p>
            {msg.text ? <p className="govuk-body app-pre-line">{msg.text}</p> : null}
            {msg.read ? null : (
              <form action={csReadAction}>
                {hidden}
                <input type="hidden" name="message" value={msg.id} />
                <Button secondary>Mark as read</Button>
              </form>
            )}
          </div>
        ))}

        <h2 className="govuk-heading-m">Texts sent</h2>
        {p.texts.length === 0 ? <p className="govuk-body">{p.textsOk ? 'None yet.' : 'None. This person did not agree to texts.'}</p> : null}
        {p.texts.map((text, i) => (
          <div key={`${text.at}-${i}`}>
            <p className="govuk-body-s govuk-!-margin-bottom-1">
              {longDate(text.at)} at {clockTime(text.at)} to {text.to}
            </p>
            <p className="app-sms">{text.body}</p>
          </div>
        ))}

        <h2 className="govuk-heading-m">History</h2>
        <ul className="govuk-list">
          {p.history.map((h, i) => (
            <li key={`${h.at}-${i}`}>
              <span className="govuk-body-s">
                {longDate(h.at)} at {clockTime(h.at)}:
              </span>{' '}
              {h.text}
            </li>
          ))}
        </ul>
      </Fresh>
    </CaseSystemShell>
  )
}
