import { type NextRequest, NextResponse } from 'next/server'
import { matchesServer, originHost, seenHost, trustedWhileDeveloping } from '@/lib/origin'
import { PERSON_COOKIE, STAFF_COOKIE, STAFF_ONLY, lockOn, newPersonSession, readPersonSession, safeNext, staffSessionValid } from '@/lib/session'

const SIGN_IN = '/staff/sign-in'
const SIGN_OUT = '/staff/sign-out'
const PERSON_ONLY = /^\/status(\/|$)/

const warned = new Set<string>()

/**
 * Only while developing (`npm run dev`). A preview pane, proxy or tunnel often shows the service at one address
 * while telling the server another, and Next.js then turns away every form. GitHub Codespaces does this when the
 * browser is on localhost:3000. For the cases `trustedWhileDeveloping()` allows, the request is passed on with
 * the browser's address, so Next.js accepts it. Anything else that does not match gets a short note in the
 * terminal with the exact line to add to .env.local. A production server never changes the header.
 */
function trustLocalPreview(request: NextRequest, headers: Headers) {
  if (process.env.NODE_ENV !== 'development' || request.method !== 'POST') return
  const from = originHost(request.headers.get('origin'))
  if (!from || matchesServer(from, request.headers)) return
  if (trustedWhileDeveloping(from, request.headers)) {
    headers.set('x-forwarded-host', from)
    return
  }
  if (warned.has(from)) return
  warned.add(from)
  console.warn(
    [
      `Forms sent from ${from} will be turned away.`,
      `The page is open at ${from}, but the request reached this server as ${seenHost(request.headers)}.`,
      'If that first address is yours, put this line in .env.local, then restart the server:',
      `QUEUELESS_ALLOWED_ORIGINS=${from}`,
    ].join('\n'),
  )
}

/** A redirect to a path on this site, keeping the host and port the browser used. */
function go(request: NextRequest, path: string) {
  const url = request.nextUrl.clone()
  const [pathname, query] = path.split('?')
  url.pathname = pathname
  url.search = query ? `?${query}` : ''
  return NextResponse.redirect(url, 307)
}

const isHttps = (request: NextRequest) =>
  request.nextUrl.protocol === 'https:' || (request.headers.get('x-forwarded-proto') || '').split(',')[0].trim() === 'https' || process.env.QUEUELESS_SECURE_COOKIES === 'on'

/**
 * Runs before every page. It does three jobs.
 *
 * 1. The staff lock. Someone who is not signed in is sent to the staff sign-in page before any page starts.
 * 2. The request pages. Someone who has not entered their details is sent to enter them. Someone whose
 *    20 minutes are up is told they were signed out. Each page they open restarts the 20 minutes.
 *    The pages and the forms still check for themselves, so this is the first of two locks and never the only one.
 * 3. A strict Content Security Policy. Each response gets a fresh one-time code (a nonce), and only scripts
 *    carrying it may run, so text injected into a page cannot run.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl
  const now = Date.now()
  let refresh: { value: string; maxAge: number } | null = null

  /* Without demo mode the demo case system does not exist, so its pages answer "not found" before anything else runs. */
  if (process.env.QUEUELESS_DEMO === 'off' && /^\/case-system(\/|$)/.test(pathname)) {
    return NextResponse.rewrite(new URL('/page-not-found', request.url), { status: 404 })
  }

  if (request.method === 'GET' || request.method === 'HEAD') {
    const staff = !lockOn() || staffSessionValid(request.cookies.get(STAFF_COOKIE)?.value, now)
    if (pathname === SIGN_IN && staff) {
      return go(request, safeNext(searchParams.get('next')))
    }
    if (!staff && STAFF_ONLY.test(pathname) && pathname !== SIGN_IN && pathname !== SIGN_OUT) {
      const next = safeNext(`${pathname}${search}`)
      return go(request, `${SIGN_IN}?next=${encodeURIComponent(next)}`)
    }

    if (PERSON_ONLY.test(pathname)) {
      const session = readPersonSession(request.cookies.get(PERSON_COOKIE)?.value, now)
      if (session.state === 'expired') {
        const out = go(request, '/signed-out?timeout=1')
        out.cookies.delete(PERSON_COOKIE)
        return out
      }
      if (session.state === 'none') return go(request, '/check')
      refresh = newPersonSession(session.ref, now)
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
  trustLocalPreview(request, headers)
  headers.set('x-nonce', nonce)
  headers.set('Content-Security-Policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', policy)
  if (refresh) {
    response.cookies.set(PERSON_COOKIE, refresh.value, { httpOnly: true, sameSite: 'strict', secure: isHttps(request), path: '/', maxAge: refresh.maxAge })
  }
  return response
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt|theme.css).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
