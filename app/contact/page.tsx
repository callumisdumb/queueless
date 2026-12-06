import { ContactDetails } from '@/components/contact'
import { Bullets, P, WarningText } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import { pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, t('contact.title')) }
}

export default async function ContactPage() {
  const { t } = await setup()
  return (
    <PublicShell>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h1 className="govuk-heading-l">{t('contact.title')}</h1>
          <P text={t('contact.intro')} />
          <WarningText text={t('urgent')} />
          <h2 className="govuk-heading-m">{t('contact.phone.title')}</h2>
          <ContactDetails t={t} full />
          <P text={t('contact.bsl')} />
          <h2 className="govuk-heading-m" id="complaints">
            {t('contact.complaints.title')}
          </h2>
          <Bullets text={t('contact.complaints.list')} />
        </div>
      </div>
    </PublicShell>
  )
}
