import { P } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import { pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, t('notFound.title')) }
}

export default async function NotFound() {
  const { t } = await setup()
  return (
    <PublicShell>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h1 className="govuk-heading-l">{t('notFound.title')}</h1>
          <P text={t('notFound.typed')} />
          <P text={t('notFound.pasted')} />
          <P text={t('notFound.call')} />
        </div>
      </div>
    </PublicShell>
  )
}
