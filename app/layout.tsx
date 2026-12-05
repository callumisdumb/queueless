import type { Metadata } from 'next'
import localFont from 'next/font/local'
import type { ReactNode } from 'react'
import './globals.css'

/* Both typefaces are under the SIL Open Font Licence and are served from this site, so no page calls another company's servers. */
const atkinson = localFont({
  src: [
    { path: './fonts/atkinson-400.woff2', weight: '400', style: 'normal' },
    { path: './fonts/atkinson-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-atkinson',
  display: 'swap',
})
const bricolage = localFont({ src: './fonts/bricolage.woff2', weight: '200 800', variable: '--font-bricolage', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'Queueless', template: '%s - Queueless' },
  description: 'Follow a request for a social care assessment. A prototype with made-up people.',
  /* Pages hold personal records, so search engines are told to stay out. */
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" className={`${atkinson.variable} ${bricolage.variable}`}>
      <body>
        <a className="skip" href="#main">
          Skip to the main content
        </a>
        {children}
      </body>
    </html>
  )
}
