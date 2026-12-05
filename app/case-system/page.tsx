import Link from 'next/link'
import { notFound } from 'next/navigation'
import { csAddAction, csResetAction } from '@/app/actions/case-system'
import { Fresh } from '@/components/client'
import { Button, Details, NotificationBanner, Tag } from '@/components/govuk'
import { CaseSystemShell } from '@/components/shell'
import { STAGE_LABELS } from '@/lib/case-system/actions'
import { listPeople } from '@/lib/case-system/store'
import { requireStaff } from '@/lib/auth'
import { longDate } from '@/lib/dates'
import { type Search, recent, setup } from '@/lib/page'
import { showRef } from '@/lib/refs'
import { demoMode } from '@/lib/service'

export const instant = false
export const metadata = { title: 'People - Demo case system' }

export default async function CaseSystemList({ searchParams }: { searchParams: Search }) {
  if (!demoMode()) notFound()
  await requireStaff('/case-system')
  const { now } = await setup()
  const sp = await searchParams
  const people = listPeople()
  const reset = recent(sp, now, 'done') === 'reset'

  return (
    <CaseSystemShell>
      <Fresh>
        {reset ? (
          <NotificationBanner title="Success" success>
            <h3 className="govuk-notification-banner__heading">The demo is back to how it started.</h3>
          </NotificationBanner>
        ) : null}
        <h1 className="govuk-heading-l">People waiting for an assessment</h1>
        <p className="govuk-body">
          Everything on these pages is made up. Select a person to move their request on, then check their reference on the public service to see what they would see.
        </p>
        <table className="govuk-table">
          <caption className="govuk-table__caption govuk-table__caption--m">{people.length} people</caption>
          <thead className="govuk-table__head">
            <tr className="govuk-table__row">
              <th scope="col" className="govuk-table__header">
                Name
              </th>
              <th scope="col" className="govuk-table__header">
                Reference
              </th>
              <th scope="col" className="govuk-table__header">
                Received
              </th>
              <th scope="col" className="govuk-table__header">
                Stage
              </th>
              <th scope="col" className="govuk-table__header">
                Messages
              </th>
            </tr>
          </thead>
          <tbody className="govuk-table__body">
            {people.map((p) => {
              const unread = p.inbox.filter((m) => !m.read).length
              return (
                <tr className="govuk-table__row" key={p.id}>
                  <th scope="row" className="govuk-table__header">
                    <Link className="govuk-link" href={`/case-system/${p.id}`} prefetch={false}>
                      {p.name}
                    </Link>
                    <br />
                    <span className="govuk-body-s">{p.id}</span>
                  </th>
                  <td className="govuk-table__cell app-reference">{showRef(p.ref)}</td>
                  <td className="govuk-table__cell">{longDate(p.receivedOn)}</td>
                  <td className="govuk-table__cell">
                    {p.closed ? <Tag colour="grey">Closed</Tag> : <Tag colour={p.stage === 'received' ? undefined : p.stage === 'waiting' ? 'yellow' : 'teal'}>{STAGE_LABELS[p.stage]}</Tag>}
                    {p.checkin && !p.checkin.reply && !p.closed ? (
                      <>
                        <br />
                        <span className="govuk-body-s">Asked if still needed</span>
                      </>
                    ) : null}
                  </td>
                  <td className="govuk-table__cell">{unread ? <Tag colour="red">{`${unread} new`}</Tag> : 'None new'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <form action={csAddAction}>
          <Button secondary>Add a made-up referral</Button>
        </form>
        <Details summary="Put the demo back to how it started">
          <form action={csResetAction}>
            <p className="govuk-body">This replaces every person in the demo case system and every record in Queueless with the original made-up people.</p>
            <Button warning>Reset the demo</Button>
          </form>
        </Details>
      </Fresh>
    </CaseSystemShell>
  )
}
