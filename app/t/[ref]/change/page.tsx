import Link from 'next/link'
import { sendChange } from '@/app/actions'
import { Missing } from '@/components/missing'
import { PublicShell } from '@/components/shell'
import { HelpLine, type Search, one } from '@/components/ui'
import { loadOne } from '@/lib/data'
import { BY_KEYS, CHANGE_TYPES, cleanRef } from '@/lib/rules'

export const instant = false
export const metadata = { title: 'Tell us what has changed' }

export default async function ChangePage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Search }) {
  const ref = cleanRef((await params).ref)
  const sp = await searchParams
  const { c, t } = await loadOne(ref)
  if (!c) return <Missing t={t} />
  const pre = one(sp.pre)
  const error = one(sp.err) === 'empty' ? t('change.error') : ''

  return (
    <PublicShell t={t} words="change">
      <main className="person" id="main" tabIndex={-1}>
        <form action={sendChange} className="stack">
          <input type="hidden" name="ref" value={c.ref} />
          <h1 className="page-h">{t('change.title')}</h1>
          <p>{t('change.intro')}</p>
          <p className="urgent">{t('urgent.form')}</p>
          {error ? (
            <p className="err" id="e-change" role="alert">
              {error}
            </p>
          ) : null}
          <fieldset className="fs" aria-describedby={error ? 'e-change' : undefined}>
            <legend className="vh">{t('change.legend')}</legend>
            {CHANGE_TYPES.map((k) => (
              <label key={k} className="tick" htmlFor={`c-t-${k}`}>
                <input type="checkbox" id={`c-t-${k}`} name="types" value={k} defaultChecked={pre === k} />
                <span>{t(`change.type.${k}`)}</span>
              </label>
            ))}
          </fieldset>
          <label className="field" htmlFor="c-text">
            {t('change.text')}
            <textarea id="c-text" name="text" maxLength={600} />
          </label>
          <label className="field" htmlFor="c-by">
            {t('change.by')}
            <select id="c-by" name="by" defaultValue="person">
              {BY_KEYS.map((k) => (
                <option key={k} value={k}>
                  {t(`change.by.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <button className="btn" type="submit">
            {t('change.send')}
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
