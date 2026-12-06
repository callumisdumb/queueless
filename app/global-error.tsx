'use client'

import { makeT } from '@/lib/wording'
import './main.css'

const t = makeT()

/** The last resort, if even the page frame cannot be made. */
export default function GlobalError() {
  return (
    <html lang="en-GB" className="govuk-template">
      <body className="govuk-template__body">
        <div className="govuk-width-container">
          <main className="govuk-main-wrapper" id="main-content">
            <h1 className="govuk-heading-l">{t('problem.title')}</h1>
            <p className="govuk-body">{t('problem.later')}</p>
            <p className="govuk-body">{t('problem.call')}</p>
          </main>
        </div>
      </body>
    </html>
  )
}
