import type { NextRequest } from 'next/server'

/**
 * True when a form post came from a page on this site. A browser always sends an Origin header with a post,
 * so a post from another site, or one with no Origin at all, is turned away.
 */
export function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || ''
    return new URL(origin).host === host
  } catch {
    return false
  }
}
