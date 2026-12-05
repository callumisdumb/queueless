import Link from 'next/link'
import { sendStop } from '@/app/actions'
import { Missing, NothingToDo } from '@/components/missing'
import { PublicShell } from '@/components/shell'
import { HelpLine } from '@/components/ui'
import { loadOne } from '@/lib/data'
import { firstName } from '@/lib/format'
import { cleanRef, finished } from '@/lib/rules'

export const instant = false
export const metadata = { title: 'Tell the team you do not need this now' }

export default async function StopPage({ params }: { params: Promise<{ ref: string }> }) {
  const ref = cleanRef((await params).ref)
  const { c, t } = await loadOne(ref)
  if (!c) return <Missing t={t} />
  if (finished(c)) return <NothingToDo t={t} title={t('stop.title')} text={t('stop.finished')} back={`/t/${c.ref}`} />

  return (
    <PublicShell t={t} words="change">
      <main className="person" id="main" tabIndex={-1}>
        <form action={sendStop} className="stack">
          <input type="hidden" name="ref" value={c.ref} />
          <h1 className="page-h">{t('stop.title')}</h1>
          <p>{t('stop.body', { first: firstName(c.name), digits: c.phone.slice(-3) })}</p>
          <button type="submit" className="btn">
            {t('stop.send')}
          </button>
          <Link className="btn quiet" href={`/t/${c.ref}`} prefetch={false}>
            {t('back')}
          </Link>
        </form>
        <HelpLine t={t} />
      </main>
    </PublicShell>
  )
}
