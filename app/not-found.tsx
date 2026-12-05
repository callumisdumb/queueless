import Link from 'next/link'
import { PublicShell } from '@/components/shell'
import { HelpLine } from '@/components/ui'
import { load } from '@/lib/data'

export const instant = false
export const metadata = { title: 'Page not found' }

export default async function NotFound() {
  const { t } = await load()
  return (
    <PublicShell t={t}>
      <main className="person" id="main" tabIndex={-1}>
        <div className="stack">
          <h1 className="page-h">{t('notfound.title')}</h1>
          <p>{t('notfound.body')}</p>
          <Link className="btn" href="/" prefetch={false}>
            {t('find.button')}
          </Link>
        </div>
        <HelpLine t={t} />
      </main>
    </PublicShell>
  )
}
