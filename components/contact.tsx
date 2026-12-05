import type { T } from '@/lib/wording'
import { P, Words } from './govuk'

/** How to reach the team, written the way the GOV.UK contact pattern writes it. */
export function ContactDetails({ t, full = false }: { t: T; full?: boolean }) {
  return (
    <>
      <ul className="govuk-list">
        <li>{t('team.name')}</li>
        <li>Telephone: {t('team.phone')}</li>
        <li>{t('team.hours')}</li>
        {full ? (
          <li>
            Email:{' '}
            <a className="govuk-link govuk-!-text-break-word" href={`mailto:${t('team.email')}`}>
              {t('team.email')}
            </a>
          </li>
        ) : null}
      </ul>
      {full ? <P text={t('team.emailReply')} /> : null}
      <P text={t('team.outOfHours')} />
      {full ? (
        <p className="govuk-body">
          <Words text={t('contact.charges')} />
        </p>
      ) : null}
    </>
  )
}
