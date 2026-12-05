/**
 * The frame around every page: skip link, header, service navigation, prototype banner, footer.
 *
 * The header is GOV.UK Frontend's generic header, which is for services that are not on GOV.UK.
 * It carries the partnership's own mark and name, never the crown or the GOV.UK name.
 */
import Link from 'next/link'
import type { ReactNode } from 'react'
import { lockOn, personRef } from '@/lib/auth'
import { demoMode, words } from '@/lib/service'
import type { T } from '@/lib/wording'
import { Words } from './govuk'

function Mark() {
  return (
    <svg className="app-header__mark" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="32" height="32" rx="9" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M7 25c3.5-4 7-4 11 0s7.5 4 11 0" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M9 17l5.5-6 4.5 4.5 3-3L27 17" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SkipLink({ t }: { t: T }) {
  return (
    <a href="#main-content" className="govuk-skip-link" data-module="govuk-skip-link">
      {t('skip')}
    </a>
  )
}

function Header({ name, href = '/', className = 'app-header' }: { name: string; href?: string; className?: string }) {
  return (
    <header className={`govuk-generic-header ${className}`}>
      <div className="govuk-generic-header__container govuk-width-container">
        <div className="govuk-generic-header__logo">
          <Link href={href} prefetch={false} className="govuk-generic-header__homepage-link">
            <Mark />
            <span className="app-header__name">{name}</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

type NavItem = { href: string; label: string; active?: boolean } | { form: string; label: string }

function ServiceNav({ name, href, items, label = 'Menu' }: { name: string; href: string; items: NavItem[]; label?: string }) {
  return (
    <section aria-label="Service information" className="govuk-service-navigation" data-module="govuk-service-navigation">
      <div className="govuk-width-container">
        <div className="govuk-service-navigation__container">
          <span className="govuk-service-navigation__service-name">
            <Link href={href} prefetch={false} className="govuk-service-navigation__link">
              {name}
            </Link>
          </span>
          {items.length ? (
            <nav aria-label={label} className="govuk-service-navigation__wrapper">
              <ul className="govuk-service-navigation__list" id="navigation">
                {items.map((item) =>
                  'form' in item ? (
                    <li className="govuk-service-navigation__item" key={item.label}>
                      <form method="post" action={item.form} className="app-service-nav-form">
                        <button type="submit" className="app-button-link">
                          {item.label}
                        </button>
                      </form>
                    </li>
                  ) : (
                    <li className={`govuk-service-navigation__item${item.active ? ' govuk-service-navigation__item--active' : ''}`} key={item.href}>
                      <Link className="govuk-service-navigation__link" href={item.href} prefetch={false} aria-current={item.active ? 'page' : undefined}>
                        {item.active ? <strong className="govuk-service-navigation__active-fallback">{item.label}</strong> : item.label}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function PhaseBanner({ t }: { t: T }) {
  return (
    <div className="govuk-phase-banner">
      <p className="govuk-phase-banner__content">
        <strong className="govuk-tag govuk-phase-banner__content__tag">Prototype</strong>
        <span className="govuk-phase-banner__text">
          {t('phase.text')}{' '}
          <Link className="govuk-link" href="/about" prefetch={false}>
            {t('phase.link')}
          </Link>
          .
        </span>
      </p>
    </div>
  )
}

function Footer({ t }: { t: T }) {
  const links: [string, string][] = [
    ['/contact', 'Contact'],
    ['/accessibility', 'Accessibility statement'],
    ['/privacy', 'Privacy'],
    ['/cookies', 'Cookies'],
    ['/about', 'About this prototype'],
  ]
  return (
    <footer className="app-footer">
      <div className="govuk-width-container">
        <h2 className="govuk-visually-hidden">Support links</h2>
        <ul className="app-footer__list">
          {links.map(([href, label]) => (
            <li key={href}>
              <Link className="govuk-link" href={href} prefetch={false}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <p className="app-footer__meta">{t('team.org')} is made up for this prototype. It is not a real organisation.</p>
        <p className="app-footer__meta">
          Built with <a className="govuk-link" href="https://frontend.design-system.service.gov.uk/">GOV.UK Frontend</a>, which is open source under the MIT licence.
        </p>
      </div>
    </footer>
  )
}

function Main({ children, back }: { children: ReactNode; back?: ReactNode }) {
  return (
    <>
      {back}
      <main className="govuk-main-wrapper" id="main-content" tabIndex={-1}>
        {children}
      </main>
    </>
  )
}

/** Pages for the public. Shows "Your request" and "Sign out" once someone has entered their details. */
export async function PublicShell({ children, back, active }: { children: ReactNode; back?: ReactNode; active?: 'request' }) {
  const { t } = words()
  const ref = await personRef()
  const items: NavItem[] = ref
    ? [
        { href: '/status', label: t('yourRequest'), active: active === 'request' },
        { form: '/sign-out', label: t('signOut') },
      ]
    : []
  return (
    <>
      <SkipLink t={t} />
      <Header name={t('team.org')} />
      <ServiceNav name={t('service.name')} href="/" items={items} />
      <div className="govuk-width-container">
        {demoMode() ? <PhaseBanner t={t} /> : null}
        <Main back={back}>{children}</Main>
      </div>
      <Footer t={t} />
    </>
  )
}

export type StaffPage = 'home' | 'wording' | 'connection' | 'case-system'

/** Pages for staff. They show no personal information: only the wording, the connection and totals. */
export function StaffShell({ children, active, back }: { children: ReactNode; active?: StaffPage; back?: ReactNode }) {
  const { t } = words()
  const items: NavItem[] = [
    { href: '/staff', label: 'Staff home', active: active === 'home' },
    { href: '/staff/wording', label: 'Wording', active: active === 'wording' },
    { href: '/staff/connection', label: 'Connection', active: active === 'connection' },
    ...(demoMode() ? [{ href: '/case-system', label: 'Demo case system' }] : []),
    ...(lockOn() ? [{ form: '/staff/sign-out', label: 'Sign out' }] : []),
  ]
  return (
    <>
      <SkipLink t={t} />
      <Header name={t('team.org')} href="/staff" />
      <ServiceNav name="Queueless staff pages" href="/staff" items={items} label="Staff menu" />
      <div className="govuk-width-container">
        {demoMode() ? <PhaseBanner t={t} /> : null}
        <Main back={back}>{children}</Main>
      </div>
      <Footer t={t} />
    </>
  )
}

/** The demo case system. It looks different on purpose, because it is a different system. */
export function CaseSystemShell({ children, back }: { children: ReactNode; back?: ReactNode }) {
  const { t } = words()
  return (
    <>
      <SkipLink t={t} />
      <div className="app-cs-strip">
        <div className="govuk-width-container">
          Demo case system. It stands in for a council system such as Eclipse, CareFirst or Liquidlogic. Everyone in it is made up.{' '}
          <Link href="/staff" prefetch={false}>
            Back to the Queueless staff pages
          </Link>
        </div>
      </div>
      <Header name="Demo case system" href="/case-system" className="app-cs-header" />
      <div className="govuk-width-container">
        <Main back={back}>{children}</Main>
      </div>
      <footer className="app-footer">
        <div className="govuk-width-container">
          <p className="app-footer__meta">
            <Words text="This screen is not part of Queueless. In a real council, staff would do all of this in their own case system, and Queueless would only see what the connector allows." />
          </p>
        </div>
      </footer>
    </>
  )
}
