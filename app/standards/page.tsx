import { StaffShell } from '@/components/shell'
import { POLICIES, POLICY_ORDER } from '@/content/policies'
import { ASSURANCE, CHECKED_ON, SERVICE_STANDARD, STATE_LABEL } from '@/content/standards'
import { isStaff } from '@/lib/auth'
import { load } from '@/lib/data'
import { outItems } from '@/lib/rules'

export const instant = false
export const metadata = { title: 'Standards and policy' }

export default async function StandardsPage() {
  const { t, cases } = await load()
  const signedIn = await isStaff()
  const owed = signedIn ? cases.reduce((n, c) => n + outItems(c, t).filter((i) => !i.done).length, 0) : 0

  return (
    <StaffShell t={t} active="standards" owed={owed} signedIn={signedIn}>
      <main className="std" id="main" tabIndex={-1}>
        <div className="stack">
          <h1 className="page-h">Standards and policy</h1>
          <p>
            How this version lines up with the rules a live public service has to meet. It is built to follow them. Nobody has assessed or certified it. Sources
            checked on {CHECKED_ON}.
          </p>
          <p className="hint">
            Queueless keeps its own look. It does not use NHS or Scottish Government branding, and it is not run or endorsed by any council or health board. The
            demo people and the demo partnership are made up.
          </p>
        </div>

        <section className="panel" aria-labelledby="h-pol">
          <h2 id="h-pol">Eligibility rules it can follow</h2>
          <p>Staff choose whose published rules apply. Each outcome keeps the rules it was decided under, and the person is told what was decided and why.</p>
          <div className="pols">
            {POLICY_ORDER.map((key) => {
              const p = POLICIES[key]
              return (
                <div key={key} className="pol">
                  <h3>{p.name}</h3>
                  <p>
                    <strong>Funds {p.fundedText}.</strong>
                  </p>
                  <p>{p.detail}</p>
                  {p.caveat ? (
                    <p>
                      <strong>{p.caveat}</strong>
                    </p>
                  ) : null}
                  <ul role="list">
                    {p.sources.map(([label, url]) => (
                      <li key={url}>
                        <a href={url}>{label}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>

        <section className="panel" aria-labelledby="h-law">
          <h2 id="h-law">Accessibility, data and assurance</h2>
          <ul className="checks" role="list">
            {ASSURANCE.map(([title, state, text, url, label]) => (
              <li key={title}>
                <span className={`status ${state}`}>{STATE_LABEL[state]}</span>
                <div>
                  <strong>{title}</strong>
                  {text}
                  {url ? (
                    <>
                      {' '}
                      <a href={url}>{label}</a>
                    </>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel" aria-labelledby="h-dsss">
          <h2 id="h-dsss">Digital Scotland Service Standard</h2>
          <p>
            The Scottish Government&apos;s standard for public services, as its service manual lists it.{' '}
            <a href="https://servicemanual.gov.scot/browse/digital-scotland-service-standard">Read the standard</a>
          </p>
          <ol className="checks" role="list">
            {SERVICE_STANDARD.map(([title, state, noteText], i) => (
              <li key={title}>
                <span className={`status ${state}`}>{STATE_LABEL[state]}</span>
                <div>
                  <strong>
                    {i + 1}. {title}
                  </strong>
                  {noteText}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="panel" aria-labelledby="h-font">
          <h2 id="h-font">Type</h2>
          <p>
            Body text is Atkinson Hyperlegible, drawn by the Braille Institute for readers with low vision. Headings are Bricolage Grotesque. Both are under the SIL
            Open Font Licence and are served with the page.
          </p>
        </section>
      </main>
    </StaffShell>
  )
}
