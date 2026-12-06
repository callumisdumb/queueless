import { staffSignInAction } from '@/app/actions/staff'
import { CleanStart, Fresh } from '@/components/client'
import { Button, ErrorSummary, NotificationBanner, P, TextInput } from '@/components/govuk'
import { StaffShell } from '@/components/shell'
import { readFlash } from '@/lib/flash'
import { type Search, one, pageTitle, setup } from '@/lib/page'
import { safeNext } from '@/lib/session'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  const flash = await readFlash('staff-sign-in')
  return { title: pageTitle(t, 'Sign in to the staff pages', !!flash?.errors.length) }
}

export default async function StaffSignInPage({ searchParams }: { searchParams: Search }) {
  const { t } = await setup()
  const sp = await searchParams
  const flash = await readFlash('staff-sign-in')
  return (
    <StaffShell>
      <CleanStart />
      <Fresh empty>
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            {one(sp.out) === '1' ? (
              <NotificationBanner title="Success" success>
                <h3 className="govuk-notification-banner__heading">You have signed out of the staff pages</h3>
              </NotificationBanner>
            ) : null}
            <ErrorSummary title={t('errorTitle')} errors={flash?.errors ?? []} />
            <h1 className="govuk-heading-l">Sign in to the staff pages</h1>
            <P text="These pages are for the team. They let you change the wording people see and check the connection to the case system." />
            <form action={staffSignInAction} noValidate>
              <input type="hidden" name="next" value={safeNext(one(sp.next))} />
              <TextInput id="passcode" label="Passcode" type="password" width={20} size="s" error={flash?.errors[0]?.text} errorPrefix={t('errorPrefix')} autoComplete="current-password" spellCheck={false} />
              <Button>Sign in</Button>
            </form>
          </div>
        </div>
      </Fresh>
    </StaffShell>
  )
}
