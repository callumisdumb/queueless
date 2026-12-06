import Link from 'next/link'
import { stillNeededAction } from '@/app/actions/person'
import { BackLink, Button, ErrorSummary, P, Radios } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import { requirePerson } from '@/lib/auth'
import { readFlash } from '@/lib/flash'
import { pageTitle, setup } from '@/lib/page'
import { getRecord } from '@/lib/store'

export const instant = false

export async function generateMetadata() {
  await requirePerson()
  const { t } = await setup()
  const flash = await readFlash('still')
  return { title: pageTitle(t, t('still.title'), !!flash?.errors.length) }
}

export default async function StillNeededPage() {
  const ref = await requirePerson()
  const { t } = await setup()
  const rec = getRecord(ref)
  const flash = await readFlash('still')
  const back = <BackLink href="/status">{t('back')}</BackLink>

  if (!rec?.checkin || rec.closed) {
    return (
      <PublicShell back={back}>
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">{t('still.none.title')}</h1>
            <P text={t('still.none.body')} />
            <p className="govuk-body">
              <Link className="govuk-link" href="/status" prefetch={false}>
                {t('yourRequest')}
              </Link>
            </p>
          </div>
        </div>
      </PublicShell>
    )
  }

  return (
    <PublicShell back={back}>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <ErrorSummary title={t('errorTitle')} errors={flash?.errors ?? []} />
          <form action={stillNeededAction} noValidate>
            <Radios
              id="still"
              legend={t('still.title')}
              hint={t('still.hint')}
              heading
              size="l"
              error={flash?.errors[0]?.text}
              errorPrefix={t('errorPrefix')}
              items={[
                { value: 'yes', label: t('still.yes') },
                { value: 'no', label: t('still.no'), hint: t('still.no.hint') },
                { value: 'unsure', label: t('still.unsure'), hint: t('still.unsure.hint') },
              ]}
            />
            <Button>{t('still.button')}</Button>
          </form>
        </div>
      </div>
    </PublicShell>
  )
}
