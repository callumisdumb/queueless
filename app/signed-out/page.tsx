import Link from 'next/link'
import { P } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import { type Search, one, pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata({ searchParams }: { searchParams: Search }) {
  const { t } = await setup()
  const timedOut = one((await searchParams).timeout) === '1'
  return { title: pageTitle(t, timedOut ? t('timeout.title') : t('signedOut.title')) }
}

export default async function SignedOutPage({ searchParams }: { searchParams: Search }) {
  const { t } = await setup()
  const timedOut = one((await searchParams).timeout) === '1'
  return (
    <PublicShell>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h1 className="govuk-heading-l">{timedOut ? t('timeout.title') : t('signedOut.title')}</h1>
          {timedOut ? <P text={t('timeout.body')} /> : null}
          <P text={t('signedOut.body')} />
          <p className="govuk-body">
            <Link className="govuk-link" href="/check" prefetch={false}>
              {t('signedOut.again')}
            </Link>
          </p>
        </div>
      </div>
    </PublicShell>
  )
}
