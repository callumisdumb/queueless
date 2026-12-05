import Link from 'next/link'
import { HelpLine } from '@/components/ui'
import type { T } from '@/lib/wording'
import { PublicShell } from './shell'

/**
 * Shown when a tracker address has a reference that matches nobody.
 * It is drawn as part of the page itself, so it reads the same with JavaScript off.
 */
export function Missing({ t }: { t: T }) {
  return (
    <PublicShell t={t}>
      <main className="person" id="main" tabIndex={-1}>
        <div className="stack">
          <h1 className="page-h">{t('find.title')}</h1>
          <p className="err" role="alert">
            {t('find.error', { phone: t('team.phone') })}
          </p>
          <Link className="btn" href="/" prefetch={false}>
            {t('find.button')}
          </Link>
        </div>
        <HelpLine t={t} />
      </main>
    </PublicShell>
  )
}

/**
 * Shown when someone opens a form that no longer applies, such as the get-ready questions after the visit.
 * Like the page above, it is drawn as part of the page, because sending the browser elsewhere from inside
 * a page only works with JavaScript on.
 */
export function NothingToDo({ t, title, text, back }: { t: T; title: string; text: string; back: string }) {
  return (
    <PublicShell t={t}>
      <main className="person" id="main" tabIndex={-1}>
        <div className="stack">
          <h1 className="page-h">{title}</h1>
          <p>{text}</p>
          <Link className="btn" href={back} prefetch={false}>
            {t('back')}
          </Link>
        </div>
        <HelpLine t={t} />
      </main>
    </PublicShell>
  )
}
