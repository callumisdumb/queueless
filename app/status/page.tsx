import Link from 'next/link'
import { Fresh } from '@/components/client'
import { ContactDetails } from '@/components/contact'
import { Bullets, Button, NotificationBanner, P, SummaryList, Table, WarningText } from '@/components/govuk'
import { Progress } from '@/components/progress'
import { PublicShell } from '@/components/shell'
import { requirePerson } from '@/lib/auth'
import { type Search, pageTitle, recent, setup } from '@/lib/page'
import { statusView } from '@/lib/status'
import { getRecord } from '@/lib/store'
import { type MessageKind, isMessageKind } from '@/lib/types'
import type { WordKey } from '@/lib/wording'

export const instant = false

async function load() {
  const ref = await requirePerson()
  const { t, now, today } = await setup()
  const rec = getRecord(ref)
  return { t, now, today, rec }
}

export async function generateMetadata() {
  const { t, today, rec } = await load()
  return { title: pageTitle(t, rec ? statusView(rec, t, today).title : t('yourRequest')) }
}

export default async function StatusPage({ searchParams }: { searchParams: Search }) {
  const { t, now, today, rec } = await load()
  const sp = await searchParams

  if (!rec) {
    /* The request has been removed: it closed more than 28 days ago, or the team removed it. */
    return (
      <PublicShell active="request">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">{t('status.closed.title')}</h1>
            <P text={t('status.closed.again')} />
            <form method="post" action="/sign-out">
              <Button secondary>{t('signOut')}</Button>
            </form>
          </div>
        </div>
      </PublicShell>
    )
  }

  const view = statusView(rec, t, today)
  const sentCode = recent(sp, now)
  const sent: MessageKind | null = isMessageKind(sentCode) ? sentCode : null

  return (
    <PublicShell active="request">
      <Fresh>
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            {sent ? (
              <NotificationBanner title={t('done.title')} success>
                <h3 className="govuk-notification-banner__heading">{t(`done.${sent}.heading` as WordKey)}</h3>
                <P text={t(`done.${sent}.body` as WordKey)} />
              </NotificationBanner>
            ) : null}
            {view.checkin ? (
              <NotificationBanner title={t('status.checkin.title')} id="checkin-title">
                <h3 className="govuk-notification-banner__heading">{t('status.checkin.heading')}</h3>
                <P text={view.checkin} />
                <p className="govuk-body">
                  <Link className="govuk-notification-banner__link" href="/status/still-needed" prefetch={false}>
                    {t('status.checkin.link')}
                  </Link>
                </p>
              </NotificationBanner>
            ) : null}

            <span className="govuk-caption-l">{view.caption}</span>
            <h1 className="govuk-heading-l">{view.title}</h1>
            <SummaryList rows={view.rows} />

            <h2 className="govuk-heading-m">{t('status.next.title')}</h2>
            {view.next.map((line, i) => (
              <P key={i} text={line} />
            ))}
            {view.removal ? <P text={view.removal} /> : null}

            {view.steps ? (
              <>
                <h2 className="govuk-heading-m">{t('status.progress.title')}</h2>
                <Progress steps={view.steps} />
              </>
            ) : null}

            {view.closed ? null : (
              <>
                <h2 className="govuk-heading-m">{t('status.change.title')}</h2>
                <P text={t('status.change.body')} />
                <ul className="govuk-list">
                  <li>
                    <Link className="govuk-link" href="/status/changed" prefetch={false}>
                      {t('status.change.link')}
                    </Link>
                  </li>
                  <li>
                    <Link className="govuk-link" href="/status/no-longer-needed" prefetch={false}>
                      {t('status.notNeeded.link')}
                    </Link>
                  </li>
                </ul>
              </>
            )}

            {view.sent.length ? (
              <>
                <Table caption={t('status.sent.title')} head={[t('status.sent.when'), t('status.sent.what')]} rows={view.sent.map((s) => [s.when, s.what])} />
                <P text={t('status.sent.note')} />
              </>
            ) : null}

            {view.closed ? null : (
              <>
                <h2 className="govuk-heading-m">{t('status.help.title')}</h2>
                <Bullets text={t('status.help.list')} />
              </>
            )}

            <h2 className="govuk-heading-m">{t('status.contact.title')}</h2>
            <ContactDetails t={t} />
            <P text={t('status.complaints')} />
            <WarningText text={t('urgent')} />

            <form method="post" action="/sign-out" className="app-no-print">
              <Button secondary>{t('signOut')}</Button>
            </form>
          </div>
        </div>
      </Fresh>
    </PublicShell>
  )
}
