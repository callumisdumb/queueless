import Link from 'next/link'
import { P } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import { pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, t('check.locked.title')) }
}

export default async function LockedPage() {
  const { t } = await setup()
  return (
    <PublicShell>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h1 className="govuk-heading-l">{t('check.locked.title')}</h1>
          <P text={t('check.locked.body')} />
          <P text={t('check.locked.call')} />
          <p className="govuk-body">
            <Link className="govuk-link" href="/" prefetch={false}>
              {t('service.name')}
            </Link>
          </p>
        </div>
      </div>
    </PublicShell>
  )
}
