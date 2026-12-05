import Link from 'next/link'
import { PublicShell } from '@/components/shell'
import { HelpLine, type Search, one } from '@/components/ui'
import { demoMode, load } from '@/lib/data'
import { cleanRef, notFunded } from '@/lib/rules'

export const instant = false
export const metadata = { title: 'Where is my assessment?' }

export default async function Home({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams
  const { t, cases } = await load()

  /*
   * The form sends the reference to /find, which redirects to the tracker or back here.
   * Arriving here with a reference in the address therefore means it matched nobody.
   */
  const typed = one(sp.ref).slice(0, 20)
  const known = !!typed && cases.some((c) => c.ref === cleanRef(typed))
  const error = typed && !known ? t('find.error', { phone: t('team.phone') }) : ''
  const people = [...cases].sort((a, b) => a.name.localeCompare(b.name))

  return (
    <PublicShell t={t} words="shared">
      <main className="person" id="main" tabIndex={-1}>
        <div className="stack">
          <h1 className="page-h">{t('find.title')}</h1>
          <p>{t('find.intro')}</p>
        </div>
        <form action="/find" method="get" className="stack">
          <label className="field" htmlFor="f-ref">
            {t('find.label')}
            <input
              type="text"
              id="f-ref"
              name="ref"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="QL-7H3K"
              defaultValue={typed}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'e-find' : undefined}
            />
          </label>
          {error ? (
            <p className="err" id="e-find" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn" type="submit">
            {t('find.button')}
          </button>
        </form>
        {demoMode() ? (
          <section className="panel stack" aria-labelledby="h-demo">
            <h2 id="h-demo">{t('find.demoTitle')}</h2>
            <p className="hint">{t('find.demoHint')}</p>
            {people.map((c) => (
              <Link key={c.ref} className="pick" href={`/t/${c.ref}`} prefetch={false}>
                <strong>{c.name}</strong>
                <span>{c.closed ? (notFunded(c) ? t('stage.notFunded') : t('find.closed')) : t(`stage.${c.stage}`)}</span>
              </Link>
            ))}
          </section>
        ) : null}
        <HelpLine t={t} />
      </main>
    </PublicShell>
  )
}
