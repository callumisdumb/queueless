import { changedAction } from '@/app/actions/person'
import { CharacterCount } from '@/components/client'
import { BackLink, Bullets, Button, ErrorSummary, P, Radios, WarningText } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import { requirePerson } from '@/lib/auth'
import { readFlash } from '@/lib/flash'
import { pageTitle, setup } from '@/lib/page'
import { getRecord } from '@/lib/store'
import { MAX_MESSAGE } from '@/lib/types'

export const instant = false

export async function generateMetadata() {
  await requirePerson()
  const { t } = await setup()
  const flash = await readFlash('changed')
  return { title: pageTitle(t, t('changed.title'), !!flash?.errors.length) }
}

export default async function ChangedPage() {
  const ref = await requirePerson()
  const { t } = await setup()
  const rec = getRecord(ref)
  const flash = await readFlash('changed')
  const errorFor = (field: string) => flash?.errors.find((e) => e.field === field)?.text
  const back = <BackLink href="/status">{t('back')}</BackLink>

  if (!rec || rec.closed) {
    return (
      <PublicShell back={back}>
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">{t('status.closed.title')}</h1>
            <P text={t('status.closed.again')} />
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
          <h1 className="govuk-heading-l">{t('changed.title')}</h1>
          <P text={t('changed.intro')} />
          <Bullets text={t('changed.intro.list')} />
          <WarningText text={t('changed.warning')} />
          <form action={changedAction} noValidate>
            <CharacterCount
              id="change"
              label={t('changed.label')}
              hint={t('changed.hint')}
              max={MAX_MESSAGE}
              value={flash?.values.change ?? ''}
              error={errorFor('change')}
              errorPrefix={t('errorPrefix')}
              messages={{ max: t('count.max', { max: MAX_MESSAGE }), left: t('count.left'), over: t('count.over') }}
            />
            <Radios
              id="phoneBack"
              legend={t('changed.phone.legend')}
              size="m"
              inline
              value={flash?.values.phoneBack}
              error={errorFor('phoneBack')}
              errorPrefix={t('errorPrefix')}
              items={[
                { value: 'yes', label: t('changed.phone.yes') },
                { value: 'no', label: t('changed.phone.no') },
              ]}
            />
            <Button>{t('changed.button')}</Button>
          </form>
        </div>
      </div>
    </PublicShell>
  )
}
