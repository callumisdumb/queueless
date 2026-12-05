import { type NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE, lockOn, safeNext, sessionIsValid } from '@/lib/session'

const SIGN_IN = '/staff/sign-in'
const SIGN_OUT = '/staff/sign-out'
const STAFF_ONLY = /^\/(staff|link|wording)(\/|$)/

/**
 * Runs before every page. It does two jobs.
 *
 * 1. The staff lock. Someone who is not signed in is sent to the sign-in page with a real redirect, before any
 *    page starts. A redirect made later, from inside a page, needs JavaScript to happen. The pages and the forms
 *    still check the sign-in themselves, so this is the first of two locks and never the only one.
 *
 * 2. A strict Content Security Policy. Each response gets a fresh one-time code (a nonce), and only scripts and
 *    styles carrying it may run, so text injected into a page cannot execute. Next.js adds the nonce to its own
 *    scripts by reading this header.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl

  if (request.method === 'GET' || request.method === 'HEAD') {
    const signedIn = !lockOn() || sessionIsValid(request.cookies.get(SESSION_COOKIE)?.value, Date.now())
    if (pathname === SIGN_IN && signedIn) {
      return NextResponse.redirect(new URL(safeNext(searchParams.get('next')), request.url), 307)
    }
    if (!signedIn && STAFF_ONLY.test(pathname) && pathname !== SIGN_IN && pathname !== SIGN_OUT) {
      const next = safeNext(`${pathname}${search}`)
      return NextResponse.redirect(new URL(`${SIGN_IN}?next=${encodeURIComponent(next)}`, request.url), 307)
    }
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const dev = process.env.NODE_ENV === 'development'
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')

  const headers = new Headers(request.headers)
  headers.set('x-nonce', nonce)
  headers.set('Content-Security-Policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', policy)
  return response
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
