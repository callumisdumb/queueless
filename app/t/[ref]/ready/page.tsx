import Link from 'next/link'
import { sendReady } from '@/app/actions'
import { Missing, NothingToDo } from '@/components/missing'
import { PublicShell } from '@/components/shell'
import { HelpLine, type Search, one } from '@/components/ui'
import { loadOne } from '@/lib/data'
import { ACCESS_KEYS, HARD_KEYS, TIME_KEYS, assessed, cleanRef } from '@/lib/rules'

export const instant = false
export const metadata = { title: 'Get ready for your visit' }

export default async function ReadyPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Search }) {
  const ref = cleanRef((await params).ref)
  const sp = await searchParams
  const { c, t } = await loadOne(ref)
  if (!c) return <Missing t={t} />
  if (c.closed || assessed(c)) return <NothingToDo t={t} title={t('prep.title')} text={t('prep.closed')} back={`/t/${c.ref}`} />
  const p = c.prep
  const error = one(sp.err) === 'empty' ? t('prep.error') : ''

  return (
    <PublicShell t={t} words="prep">
      <main className="person" id="main" tabIndex={-1}>
        <form action={sendReady} className="stack">
          <input type="hidden" name="ref" value={c.ref} />
          <h1 className="page-h">{t('prep.title')}</h1>
          <p>{t('prep.intro')}</p>
          <p className="note">{t('prep.note')}</p>
          {error ? (
            <p className="err" id="e-prep" role="alert">
              {error}
            </p>
          ) : null}
          <label className="field" htmlFor="p-matters">
            {t('prep.q.matters')}
            <textarea id="p-matters" name="matters" maxLength={400} defaultValue={p?.matters ?? ''} aria-invalid={error ? true : undefined} aria-describedby={error ? 'e-prep' : undefined} />
          </label>
          <fieldset className="fs">
            <legend>{t('prep.q.hard')}</legend>
            {HARD_KEYS.map((k) => (
              <label key={k} className="tick" htmlFor={`p-h-${k}`}>
                <input type="checkbox" id={`p-h-${k}`} name="hard" value={k} defaultChecked={!!p?.hard.includes(k)} />
                <span>{t(`prep.hard.${k}`)}</span>
              </label>
            ))}
          </fieldset>
          <label className="field" htmlFor="p-who">
            {t('prep.q.who')}
            <input type="text" id="p-who" name="who" maxLength={120} autoComplete="off" defaultValue={p?.who ?? ''} />
          </label>
          <label className="field" htmlFor="p-access">
            {t('prep.q.access')}
            <select id="p-access" name="access" defaultValue={p?.access ?? ''} aria-describedby="p-access-hint">
              <option value="">{t('prep.access.choose')}</option>
              {ACCESS_KEYS.map((k) => (
                <option key={k} value={k}>
                  {t(`prep.access.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <p className="hint" id="p-access-hint">
            {t('prep.accessHint')}
          </p>
          <fieldset className="fs">
            <legend>{t('prep.q.when')}</legend>
            {TIME_KEYS.map((k) => (
              <label key={k} className="tick" htmlFor={`p-t-${k}`}>
                <input type="checkbox" id={`p-t-${k}`} name="times" value={k} defaultChecked={!!p?.times.includes(k)} />
                <span>{t(`prep.time.${k}`)}</span>
              </label>
            ))}
            <label className="tick" htmlFor="p-short">
              <input type="checkbox" id="p-short" name="short" defaultChecked={!!p?.short} />
              <span>{t('prep.short')}</span>
            </label>
          </fieldset>
          <label className="field" htmlFor="p-comms">
            {t('prep.q.comms')}
            <input type="text" id="p-comms" name="comms" maxLength={200} autoComplete="off" defaultValue={p?.comms ?? ''} aria-describedby="p-comms-hint" />
          </label>
          <p className="hint" id="p-comms-hint">
            {t('prep.commsHint')}
          </p>
          <button className="btn" type="submit">
            {t('prep.send')}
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
