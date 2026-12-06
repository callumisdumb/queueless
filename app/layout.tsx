import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import './main.css'

/*
 * main.css is made from styles/main.scss by `npm run styles`, which runs before `dev` and `build`.
 * It is GOV.UK Frontend with the partnership's colour and a system typeface, plus a few styles of our own.
 */

export const metadata: Metadata = {
  title: { default: 'Check your social care assessment request', template: '%s' },
  description: 'Check how a request for a social care assessment is going. A prototype with made-up people.',
  /* The pages are about people's requests, so search engines are told to stay out. */
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#106165',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className="govuk-template">
      <body className="govuk-template__body">
        {/* The organisation's colour and, for a private provider, its own look. It is chosen when the page is requested, so it cannot be bundled. See app/theme.css/route.ts. */}
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/theme.css" />
        {children}
      </body>
    </html>
  )
}
