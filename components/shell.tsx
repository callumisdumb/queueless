import Link from 'next/link'
import type { ReactNode } from 'react'
import { resetDemo } from '@/app/actions'
import { isStaff, lockOn } from '@/lib/auth'
import { demoMode } from '@/lib/data'
import type { T } from '@/lib/wording'
import { Fresh } from './client'

function Mark({ href }: { href: string }) {
  return (
    <Link className="mark" href={href} prefetch={false}>
      <i aria-hidden="true" />
      Queueless
    </Link>
  )
}

/**
 * The frame around every page the public sees: the name, and in demo mode the warning strip.
 * Staff also get a link to the lines of wording used on the page they are looking at.
 */
export async function PublicShell({ t, words, signIn = false, children }: { t: T; words?: string; signIn?: boolean; children: ReactNode }) {
  const staff = await isStaff()
  return (
    <Fresh empty={signIn}>
      <header>
        <div className="bar">
          <Mark href="/" />
        </div>
        {demoMode() || staff ? (
          <div className="demo sub">
            {demoMode() ? <span>{t('banner.demo')}</span> : null}
            {staff ? (
              <Link href="/staff" prefetch={false}>
                Staff side
              </Link>
            ) : null}
            {staff && words ? (
              <Link href={`/wording?g=${words}`} prefetch={false}>
                Change the wording on this page
              </Link>
            ) : null}
          </div>
        ) : null}
      </header>
      {children}
      <About t={t} canReset={false} />
    </Fresh>
  )
}

export type StaffTab = 'queue' | 'link' | 'wording' | 'standards'
const TABS: [StaffTab, string, string][] = [
  ['queue', '/staff', 'Queue'],
  ['link', '/link', 'Link'],
  ['wording', '/wording', 'Wording'],
  ['standards', '/standards', 'Standards'],
]

/** The frame around the staff pages. `owed` is how many things are waiting to be copied into the case system. */
export function StaffShell({ t, active, owed, signedIn = true, children }: { t: T; active: StaffTab; owed: number; signedIn?: boolean; children: ReactNode }) {
  return (
    <Fresh>
      <header>
        <div className="bar">
          <Mark href="/staff" />
          <nav className="switch" aria-label="Staff pages">
            {TABS.map(([id, href, label]) => (
              <Link key={id} href={href} prefetch={false} aria-current={active === id ? 'page' : undefined}>
                {label}
                {id === 'link' && owed > 0 ? (
                  <>
                    <span className="count" aria-hidden="true">
                      {owed}
                    </span>
                    <span className="vh">, {owed} to record</span>
                  </>
                ) : null}
              </Link>
            ))}
          </nav>
        </div>
        <div className="demo sub">
          {demoMode() ? <span>{t('banner.demo')}</span> : null}
          <Link href="/" prefetch={false}>
            Person side
          </Link>
          {lockOn() ? (
            signedIn ? (
              /* A plain form to a plain address, so signing out loads a whole new page and nothing of the staff pages stays in memory. */
              <form action="/staff/sign-out" method="post">
                <button type="submit">Sign out</button>
              </form>
            ) : (
              <Link href="/staff/sign-in" prefetch={false}>
                Staff sign-in
              </Link>
            )
          ) : (
            <span>Staff pages are open. Set a passcode before real use.</span>
          )}
        </div>
      </header>
      {children}
      <About t={t} canReset={signedIn} />
    </Fresh>
  )
}

/** What is real and what is pretend. Only shown in demo mode. */
function About({ t, canReset }: { t: T; canReset: boolean }) {
  if (!demoMode()) return null
  return (
    <footer className="about">
      <details>
        <summary>About this demo</summary>
        <div className="stack">
          <p>
            <strong>Working:</strong> the tracker, change reports, check-ins, get-ready answers, the queue, priority changes with a reason, stage moves,
            eligibility outcomes under a chosen policy, the headline counts, the list of things to record in the case system, and the Wording page.
          </p>
          <p>
            <strong>Pretend:</strong> the people, {t('team.org')}, the phone numbers, the texts and the link itself. Nothing is sent to anyone and no case
            system is connected.
          </p>
          <p>
            <strong>Why it matters:</strong> in July 2026, 6,600 people in Scotland were waiting for a social care assessment and 3,001 were waiting for care
            at home.{' '}
            <a href="https://www.publichealthscotland.scot/publications/people-requiring-a-social-care-assessment-and-care-at-home-services/people-requiring-a-social-care-assessment-and-care-at-home-services-28-july-2026/">
              Public Health Scotland figures
            </a>
          </p>
          <p>Everything is saved on the server, so anyone who opens this site sees the same people and the same changes.</p>
          {canReset ? (
            <form action={resetDemo} className="stack">
              <p>
                <strong>Reset puts the starting people, rules and case system back for everyone.</strong> Changes to wording are kept.
              </p>
              <div className="rowgap">
                <button type="submit" className="btn quiet small">
                  Reset the demo data
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </details>
    </footer>
  )
}
