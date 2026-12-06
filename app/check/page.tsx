import { checkAction } from '@/app/actions/person'
import { BackLink, Button, DateInput, Details, ErrorSummary, Inset, P, TextInput } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import type { Part } from '@/lib/dob'
import { readFlash } from '@/lib/flash'
import { pageTitle, setup } from '@/lib/page'
import { showRef } from '@/lib/refs'
import { EXAMPLE_REF } from '@/lib/service'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  const flash = await readFlash('check')
  return { title: pageTitle(t, t('check.title'), !!flash?.errors.length) }
}

export default async function CheckPage() {
  const { t } = await setup()
  const flash = await readFlash('check')
  const errorFor = (field: string) => flash?.errors.find((e) => e.field === field)?.text
  const values = flash?.values ?? {}
  const tries = Number(flash?.extra?.triesLeft) || 0
  const example = showRef(EXAMPLE_REF)
  return (
    <PublicShell back={<BackLink href="/">{t('back')}</BackLink>}>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <ErrorSummary title={t('errorTitle')} errors={flash?.errors ?? []} />
          <h1 className="govuk-heading-l">{t('check.title')}</h1>
          {tries ? <Inset>{tries === 1 ? t('check.triesLeft.one') : t('check.triesLeft.many', { tries })}</Inset> : null}
          <P text={t('check.someoneElse')} />
          <form action={checkAction} noValidate>
            <TextInput
              id="ref"
              label={t('check.ref.label')}
              hint={t('check.ref.hint', { example })}
              size="m"
              width={10}
              value={values.ref}
              error={errorFor('ref')}
              errorPrefix={t('errorPrefix')}
              autoComplete="off"
              spellCheck={false}
              autoCapitalize="characters"
            />
            <DateInput
              id="dob"
              legend={t('check.dob.legend')}
              hint={t('check.dob.hint')}
              values={{ day: values.day, month: values.month, year: values.year }}
              badParts={(flash?.extra?.dobParts as Part[] | undefined) ?? []}
              labels={{ day: t('check.dob.day'), month: t('check.dob.month'), year: t('check.dob.year') }}
              error={errorFor('dob')}
              errorPrefix={t('errorPrefix')}
              birthday
            />
            <Button>{t('check.button')}</Button>
          </form>
          <Details summary={t('check.noRef.summary')}>
            <P text={t('check.noRef.body')} />
          </Details>
        </div>
      </div>
    </PublicShell>
  )
}
