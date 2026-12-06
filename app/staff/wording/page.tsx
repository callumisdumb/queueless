import Link from 'next/link'
import { restoreAllWordingAction, restoreWordingAction, saveWordingAction } from '@/app/actions/staff'
import { Button, Details, ErrorSummary, Inset, NotificationBanner, Tag } from '@/components/govuk'
import { StaffShell } from '@/components/shell'
import { requireStaff } from '@/lib/auth'
import { example } from '@/lib/examples'
import { readFlash } from '@/lib/flash'
import { type Search, one, pageTitle, recent, setup } from '@/lib/page'
import { textSize } from '@/lib/sms'
import { styleNotes } from '@/lib/style'
import { COMMON, DEFAULTS, GROUPS, MAX_WORDING, WORD_KEYS, type WordKey, groupOf, markers } from '@/lib/wording'
import { sector } from '@/lib/sector'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  const flash = await readFlash('wording')
  return { title: pageTitle(t, 'Wording', !!flash?.errors.length) }
}

const LONGER: Record<string, string> = { sms: 'text', ref: 'reference', dob: 'date of birth', cis: 'Care Information Scotland' }

/** Turns a key such as check.error.refEmpty into words a person can scan: "Error, reference empty". */
function plain(key: WordKey): string {
  const parts = key.split('.')
  const words = (groupOf(key).id === 'shared' || parts.length === 1 ? parts : parts.slice(1))
    .map((part) => LONGER[part] ?? part.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase())
    .join(', ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const NOTICES: Record<string, string> = {
  saved: 'Wording saved. It is live now.',
  restored: 'The original wording is back.',
  'restored-all': 'Every line is back to the original wording.',
}

export default async function WordingPage({ searchParams }: { searchParams: Search }) {
  await requireStaff('/staff/wording')
  const sp = await searchParams
  const { t, overrides, base, now } = await setup()
  const flash = await readFlash('wording')
  const notice = NOTICES[recent(sp, now, 'done')]

  const q = one(sp.q).trim().slice(0, 60)
  const needle = q.toLowerCase()
  const failingKey = flash?.values.key ?? ''
  const picked = GROUPS.find((g) => g.id === (one(sp.g) || (failingKey ? groupOf(failingKey as WordKey).id : ''))) ?? GROUPS[0]
  const shown = WORD_KEYS.filter((key) => (needle ? `${key} ${base[key]} ${overrides[key] ?? ''}`.toLowerCase().includes(needle) : groupOf(key).id === picked.id))
  const changed = Object.keys(overrides).length
  const changedIn = (id: string) => WORD_KEYS.filter((key) => overrides[key] !== undefined && groupOf(key).id === id).length

  return (
    <StaffShell active="wording">
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          {notice ? (
            <NotificationBanner title="Success" success>
              <h3 className="govuk-notification-banner__heading">{notice}</h3>
            </NotificationBanner>
          ) : null}
          <ErrorSummary title={t('errorTitle')} errors={flash?.errors ?? []} />
          <h1 className="govuk-heading-l">Wording</h1>
          <p className="govuk-body">Every line people read on the service, and every text message they are sent. A change you save here is live straight away.</p>
          <Inset>
            <p className="govuk-body">
              Words in curly brackets, such as {'{date}'}, are filled in by the page, so keep them in. You can use {Object.keys(COMMON).map((m) => `{${m}}`).join(', ')} in any line.
            </p>
            <p className="govuk-body">Write a link as [words](https://address), or [words](/page) for a page on this service.</p>
            <p className="govuk-body">
              The privacy notice, cookies page, accessibility statement and About page are longer, so they live in files in content/pages.
            </p>
            <p className="govuk-body govuk-!-margin-bottom-0">
              {sector() === 'private'
                ? 'This service is set up for a private provider, so some lines start from the private-provider wording in content/presets/private.json.'
                : 'This service is set up for a public body. Set QUEUELESS_SECTOR=private for a private provider, which changes some lines, such as where complaints go.'}
            </p>
          </Inset>
          <form action="/staff/wording" method="get" role="search" className="govuk-!-margin-bottom-6">
            <div className="govuk-form-group govuk-!-margin-bottom-3">
              <label className="govuk-label govuk-label--s" htmlFor="q">
                Search the wording
              </label>
              <div className="govuk-hint" id="q-hint">
                For example, assessment, 999 or booked
              </div>
              <input className="govuk-input govuk-input--width-20" id="q" name="q" type="search" defaultValue={q} aria-describedby="q-hint" />
            </div>
            <div className="govuk-button-group">
              <Button secondary>Search</Button>
              {q ? (
                <Link className="govuk-link" href="/staff/wording" prefetch={false}>
                  Clear the search
                </Link>
              ) : null}
            </div>
          </form>
        </div>
      </div>

      <div className="govuk-grid-row">
        <div className="govuk-grid-column-one-third">
          <nav aria-label="Groups of wording">
            <h2 className="govuk-heading-s">Groups</h2>
            <ul className="app-word__groups">
              {GROUPS.map((g) => (
                <li key={g.id}>
                  <Link className="govuk-link" href={`/staff/wording?g=${g.id}`} prefetch={false} aria-current={!needle && g.id === picked.id ? 'page' : undefined}>
                    {g.title}
                  </Link>
                  {changedIn(g.id) ? <span className="govuk-body-s"> ({changedIn(g.id)} changed)</span> : null}
                </li>
              ))}
            </ul>
          </nav>
          <p className="govuk-body-s">{changed === 0 ? 'No lines have been changed.' : `${changed} ${changed === 1 ? 'line has' : 'lines have'} been changed.`}</p>
        </div>

        <div className="govuk-grid-column-two-thirds">
          <h2 className="govuk-heading-m">{needle ? `Lines with "${q}"` : picked.title}</h2>
          {needle ? null : <p className="govuk-body">{picked.hint}</p>}
          {shown.length === 0 ? <p className="govuk-body">No lines match that. Try a different word.</p> : null}
          {shown.map((key) => {
            const isChanged = overrides[key] !== undefined
            const current = overrides[key] ?? base[key]
            const failing = failingKey === key && !!flash?.errors.length
            const value = failing ? (flash?.values.draft ?? current) : current
            const own = markers(DEFAULTS[key]).filter((m) => !(m in COMMON))
            const reads = example(key, t, current)
            const size = key.startsWith('sms.') ? textSize(reads ?? t(key)) : null
            const notes = styleNotes(value)
            const describedBy = [own.length ? `m-${key}` : '', failing ? `e-${key}` : ''].filter(Boolean).join(' ') || undefined
            return (
              <div className="app-word" id={`w-${key}`} key={key}>
                <form action={saveWordingAction}>
                  <input type="hidden" name="key" value={key} />
                  {q ? <input type="hidden" name="q" value={q} /> : <input type="hidden" name="g" value={picked.id} />}
                  <div className={`govuk-form-group${failing ? ' govuk-form-group--error' : ''}`}>
                    <label className="govuk-label govuk-label--s" htmlFor={`f-${key}`}>
                      {plain(key)} {isChanged ? <Tag colour="yellow">Changed</Tag> : null}
                    </label>
                    {own.length ? (
                      <div className="govuk-hint" id={`m-${key}`}>
                        Filled in by the page: {own.map((m) => `{${m}}`).join(', ')}
                      </div>
                    ) : null}
                    {failing ? (
                      <p className="govuk-error-message" id={`e-${key}`}>
                        <span className="govuk-visually-hidden">{t('errorPrefix')}</span> {flash?.errors[0].text}
                      </p>
                    ) : null}
                    <textarea
                      className={`govuk-textarea${failing ? ' govuk-textarea--error' : ''}`}
                      id={`f-${key}`}
                      name="value"
                      rows={Math.min(10, Math.max(2, Math.ceil(value.length / 60) + value.split('\n').length - 1))}
                      defaultValue={value}
                      maxLength={MAX_WORDING + 200}
                      aria-describedby={describedBy}
                    />
                  </div>
                  {reads ? (
                    <p className="app-word__reads">
                      <span className="govuk-!-font-weight-bold">Reads as: </span>
                      {reads}
                    </p>
                  ) : null}
                  {size ? (
                    <p className="govuk-body-s">
                      {reads ? 'That example is' : 'This is'} {size.length} characters, so it is sent as {size.parts === 1 ? '1 text' : `${size.parts} texts`}.
                      {size.odd.length ? ` It uses ${size.odd.join(' ')}, which leaves room for fewer characters in each text.` : ''}
                    </p>
                  ) : null}
                  {notes.length ? (
                    <div className="govuk-inset-text govuk-!-margin-top-0">
                      <p className="govuk-body-s govuk-!-margin-bottom-1 govuk-!-font-weight-bold">House style</p>
                      <ul className="govuk-list govuk-list--bullet govuk-body-s govuk-!-margin-bottom-0">
                        {notes.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {isChanged ? (
                    <Details summary="See the original wording">
                      <p className="govuk-body app-pre-line">{base[key]}</p>
                    </Details>
                  ) : null}
                  <div className="govuk-button-group">
                    <Button>
                      Save<span className="govuk-visually-hidden"> {plain(key)}</span>
                    </Button>
                    {isChanged ? (
                      <button type="submit" formAction={restoreWordingAction} formNoValidate className="govuk-button govuk-button--secondary" data-module="govuk-button">
                        Use the original<span className="govuk-visually-hidden"> for {plain(key)}</span>
                      </button>
                    ) : null}
                  </div>
                  <p className="app-word__key">Key: {key}</p>
                </form>
              </div>
            )
          })}

          {changed ? (
            <Details summary="Put every line back to the original wording">
              <form action={restoreAllWordingAction}>
                <p className="govuk-body">This undoes {changed === 1 ? 'the 1 change' : `all ${changed} changes`} made on this page. You cannot undo this.</p>
                <Button warning>Put every line back</Button>
              </form>
            </Details>
          ) : null}
        </div>
      </div>
    </StaffShell>
  )
}
