import Link from 'next/link'
import { NotificationBanner, P, WarningText } from '@/components/govuk'
import { StaffShell } from '@/components/shell'
import { lockOn, requireStaff } from '@/lib/auth'
import { caseSystem } from '@/lib/connector'
import { daysFrom, longDate, waited } from '@/lib/dates'
import { pageTitle, setup } from '@/lib/page'
import { demoMode } from '@/lib/service'
import { allRecords, countOutgoing, getSetting } from '@/lib/store'
import { STAGES, type StageId } from '@/lib/types'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, 'Staff pages') }
}

const STAGE_NAMES: Record<StageId, string> = {
  received: 'Received, not checked yet',
  waiting: 'On the waiting list',
  allocated: 'With a worker',
  booked: 'Assessment booked',
  assessed: 'Assessment done',
}

export default async function StaffHome() {
  await requireStaff('/staff')
  const { today } = await setup()
  const records = allRecords()
  const open = records.filter((r) => !r.closed)
  const count = (stage: StageId) => open.filter((r) => r.stage === stage).length
  const waits = open.filter((r) => r.stage === 'waiting').map((r) => daysFrom(r.receivedOn, today))
  const longest = waits.length ? Math.max(...waits) : 0
  const asked = open.filter((r) => r.checkin).length
  const closedRecently = records.filter((r) => r.closed && daysFrom(r.closed.on, today) < 28).length
  const outbox = countOutgoing()
  const lastSync = getSetting('lastSync')
  const cs = caseSystem()

  return (
    <StaffShell active="home">
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h1 className="govuk-heading-l">Staff pages</h1>
          <P text="Queueless shows people how far their request for a social care assessment has got, and passes their messages to the case system. It does not hold names, case notes or decisions. To work on someone's request, use the case system." />
          {!lockOn() ? <WarningText text="These pages are not locked, because no staff passcode is set. That is only acceptable for a demo with made-up people. Set STAFF_PASSCODE before any real use." /> : null}
          {outbox ? (
            <NotificationBanner title="Important">
              <p className="govuk-notification-banner__heading">
                {outbox === 1 ? '1 message is' : `${outbox} messages are`} waiting to be passed to the case system.{' '}
                <Link className="govuk-notification-banner__link" href="/staff/connection" prefetch={false}>
                  Check the connection
                </Link>
              </p>
            </NotificationBanner>
          ) : null}
        </div>
      </div>

      <h2 className="govuk-heading-m">Open requests</h2>
      <p className="govuk-body">These are totals only. They come from the status records Queueless holds, which have no names in them.</p>
      <ul className="app-stats">
        {STAGES.map((stage) => (
          <li key={stage}>
            <span className="app-figure">{count(stage)}</span>
            {STAGE_NAMES[stage]}
          </li>
        ))}
        <li>
          <span className="app-figure">{asked}</span>
          Asked if they still need an assessment, no answer yet
        </li>
        <li>
          <span className="app-figure">{waits.length ? waited(longest) : 'None'}</span>
          Longest wait on the waiting list
        </li>
        <li>
          <span className="app-figure">{closedRecently}</span>
          Closed in the last 28 days
        </li>
      </ul>

      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h2 className="govuk-heading-m">What you can do here</h2>
          <ul className="govuk-list govuk-list--spaced">
            <li>
              <Link className="govuk-link govuk-!-font-weight-bold" href="/staff/wording" prefetch={false}>
                Change the wording
              </Link>
              <br />
              Every line people read on the service, and every text message they are sent.
            </li>
            <li>
              <Link className="govuk-link govuk-!-font-weight-bold" href="/staff/connection" prefetch={false}>
                Check the connection to the case system
              </Link>
              <br />
              What Queueless copies, what it never copies, and when it last updated.
            </li>
            {demoMode() ? (
              <li>
                <Link className="govuk-link govuk-!-font-weight-bold" href="/case-system" prefetch={false}>
                  Open the demo case system
                </Link>
                <br />
                Stands in for Eclipse, CareFirst or Liquidlogic. Move made-up requests on and see what people would see.
              </li>
            ) : null}
          </ul>
          <p className="govuk-body-s">
            {cs ? `Connected to ${cs.name}.` : 'No case system is connected.'} {lastSync ? `Last full update ${longDate(lastSync)}.` : 'Not updated yet.'}
          </p>
        </div>
      </div>
    </StaffShell>
  )
}
