import { syncNowAction } from '@/app/actions/staff'
import { Button, NotificationBanner, P, SummaryList, Table, Tag } from '@/components/govuk'
import { StaffShell } from '@/components/shell'
import { AYRSHIRE, FIELD_REASONS, GUARD_RAILS, NEVER_COPIED, SYSTEMS, SYSTEM_ORDER, type Readiness } from '@/content/systems'
import { requireStaff } from '@/lib/auth'
import { COPIED_FIELDS, caseSystem } from '@/lib/connector'
import { clockTime, longDate } from '@/lib/dates'
import { type Search, pageTitle, recent, setup } from '@/lib/page'
import { RETENTION_DAYS } from '@/lib/retention'
import { countOutgoing, countRecords, getSetting } from '@/lib/store'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, 'Connection to the case system') }
}

const READINESS: Record<Readiness, 'green' | 'yellow' | 'grey' | 'red'> = { Likely: 'green', Possible: 'yellow', Unknown: 'grey', 'Not expected': 'red' }

export default async function ConnectionPage({ searchParams }: { searchParams: Search }) {
  await requireStaff('/staff/connection')
  const { now } = await setup()
  const sp = await searchParams
  const cs = caseSystem()
  const lastSync = getSetting('lastSync')
  const outbox = countOutgoing()

  return (
    <StaffShell active="connection">
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          {recent(sp, now, 'done') === 'synced' ? (
            <NotificationBanner title="Success" success>
              <h3 className="govuk-notification-banner__heading">Every request is up to date with the case system.</h3>
            </NotificationBanner>
          ) : null}
          <h1 className="govuk-heading-l">Connection to the case system</h1>
          <P text="The case system is the record. Queueless reads a short, fixed list of fields from it, and passes people's messages back to it. Everything else stays in the case system." />
          <SummaryList
            rows={[
              { key: 'Connected to', value: cs ? cs.name : 'No case system is connected' },
              { key: 'Last full update', value: lastSync ? `${longDate(lastSync)} at ${clockTime(lastSync)}` : 'Not updated yet' },
              { key: 'Requests Queueless knows about', value: String(countRecords()) },
              { key: 'Messages waiting to be passed on', value: outbox ? <Tag colour="red">{outbox}</Tag> : '0' },
              { key: 'Closed requests are deleted', value: `${RETENTION_DAYS} days after they close` },
            ]}
          />
          {cs ? (
            <form action={syncNowAction}>
              <Button secondary>Update every request now</Button>
            </form>
          ) : null}

          <h2 className="govuk-heading-m">What Queueless copies</h2>
          <p className="govuk-body">Only these fields. A test fails if the connector ever copies anything else.</p>
          <Table head={['Field', 'Why it is needed']} rows={COPIED_FIELDS.map((f) => [<code key={f}>{f}</code>, FIELD_REASONS[f]])} />

          <h2 className="govuk-heading-m">What Queueless never copies</h2>
          <ul className="govuk-list govuk-list--bullet">
            {NEVER_COPIED.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <h2 className="govuk-heading-m">What goes back to the case system</h2>
          <ul className="govuk-list govuk-list--bullet">
            <li>Answers to the question about still needing an assessment</li>
            <li>Changes people tell us about, in their own words, and whether they want a phone call</li>
            <li>Requests to close a request, with the reason if they gave one</li>
          </ul>
          <p className="govuk-body">Each message is deleted from Queueless as soon as the case system has it. Queueless keeps only what kind of message it was and when it was sent.</p>

          <h2 className="govuk-heading-m">Text messages</h2>
          <p className="govuk-body">
            Queueless decides when a text is due and what it says. It never holds phone numbers. It asks the case system side to send each text to the number on the record,
            and only if the person agreed to texts.
          </p>

          <h2 className="govuk-heading-m">Rules the service keeps to</h2>
          <ul className="govuk-list govuk-list--bullet">
            {GUARD_RAILS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <h2 className="govuk-heading-m">Connecting to a real case system</h2>
          <p className="govuk-body">Three things are needed from the supplier: a status view, a way to add a message to the record, and a way to send a text to the number on the record.</p>
          {SYSTEM_ORDER.map((key) => {
            const s = SYSTEMS[key]
            return (
              <section key={key} aria-labelledby={`sys-${key}`}>
                <h3 className="govuk-heading-s" id={`sys-${key}`}>
                  {s.name}, from {s.by}
                </h3>
                <p className="govuk-body">{s.about}</p>
                <Table
                  head={['Connection', 'How likely', 'How']}
                  rows={(
                    [
                      ['Status view', s.routes.status],
                      ['Messages into the record', s.routes.messages],
                      ['Texts to the number on the record', s.routes.texts],
                    ] as const
                  ).map(([label, [ready, how]]) => [label, <Tag key="t" colour={READINESS[ready]}>{ready}</Tag>, how])}
                />
                <p className="govuk-body-s">
                  Sources:{' '}
                  {s.sources.map(([label, url], i) => (
                    <span key={url}>
                      {i ? ', ' : ''}
                      <a className="govuk-link" href={url} rel="noreferrer">
                        {label}
                      </a>
                    </span>
                  ))}
                </p>
              </section>
            )
          })}

          <h2 className="govuk-heading-m">Case systems in Ayrshire</h2>
          <SummaryList
            rows={AYRSHIRE.map(([name, text, url, label]) => ({
              key: name,
              value: (
                <>
                  {text}{' '}
                  <a className="govuk-link" href={url} rel="noreferrer">
                    {label}
                  </a>
                </>
              ),
            }))}
          />
        </div>
      </div>
    </StaffShell>
  )
}
