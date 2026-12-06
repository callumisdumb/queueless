import { notNeededAction } from '@/app/actions/person'
import { CharacterCount } from '@/components/client'
import { BackLink, Button, ErrorSummary, P } from '@/components/govuk'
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
  const flash = await readFlash('not-needed')
  return { title: pageTitle(t, t('notNeeded.title'), !!flash?.errors.length) }
}

export default async function NotNeededPage() {
  const ref = await requirePerson()
  const { t } = await setup()
  const rec = getRecord(ref)
  const flash = await readFlash('not-needed')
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
          <h1 className="govuk-heading-l">{t('notNeeded.title')}</h1>
          <P text={t('notNeeded.body')} />
          <P text={t('notNeeded.again')} />
          <form action={notNeededAction} noValidate>
            <CharacterCount
              id="reason"
              label={t('notNeeded.label')}
              hint={t('notNeeded.hint')}
              max={MAX_MESSAGE}
              rows={3}
              size="s"
              value={flash?.values.reason ?? ''}
              error={flash?.errors[0]?.text}
              errorPrefix={t('errorPrefix')}
              messages={{ max: t('count.max', { max: MAX_MESSAGE }), left: t('count.left'), over: t('count.over') }}
            />
            <Button>{t('notNeeded.button')}</Button>
          </form>
        </div>
      </div>
    </PublicShell>
  )
}
