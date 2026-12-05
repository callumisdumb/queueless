import { redirect } from 'next/navigation'
import { signIn } from '@/app/actions'
import { CleanStart } from '@/components/client'
import { PublicShell } from '@/components/shell'
import { Notice, type Search, one } from '@/components/ui'
import { isStaff, lockOn, safeNext } from '@/lib/auth'
import { load } from '@/lib/data'
import { STAFF_ERRORS } from '@/lib/notices'

export const instant = false
export const metadata = { title: 'Staff sign-in' }

export default async function SignInPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams
  const next = safeNext(one(sp.next))
  if (!lockOn() || (await isStaff())) redirect(next)
  const { t } = await load()
  const err = one(sp.err)
  const problem = err === 'wrong' || err === 'locked' ? STAFF_ERRORS[err] : ''

  return (
    <PublicShell t={t} signIn>
      <main className="signin" id="main" tabIndex={-1}>
        <h1 className="page-h">Staff sign-in</h1>
        {problem ? <Notice bad>{problem}</Notice> : null}
        <form action={signIn} className="stack">
          <input type="hidden" name="next" value={next} />
          <label className="field" htmlFor="passcode">
            Passcode
            <input type="password" id="passcode" name="passcode" autoComplete="current-password" required aria-invalid={problem ? true : undefined} />
          </label>
          <button type="submit" className="btn">
            Sign in
          </button>
        </form>
        <p className="hint">This page is for the team. If you are waiting for an assessment, go back and enter your reference.</p>
      </main>
      <CleanStart />
    </PublicShell>
  )
}
