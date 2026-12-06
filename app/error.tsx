'use client'

/**
 * Shown if something goes wrong while a page is being made. The problem may be with the database, so this
 * page uses the wording file as it is shipped, without any changes saved on the Wording page.
 */
import { P } from '@/components/govuk'
import { makeT } from '@/lib/wording'

const t = makeT()

export default function ProblemPage() {
  return (
    <div className="govuk-width-container">
      <main className="govuk-main-wrapper" id="main-content">
        <div className="govuk-grid-row">
          <div className="govuk-grid-column-two-thirds">
            <h1 className="govuk-heading-l">{t('problem.title')}</h1>
            <P text={t('problem.later')} />
            <P text={t('problem.notSent')} />
            <P text={t('problem.call')} />
          </div>
        </div>
      </main>
    </div>
  )
}
