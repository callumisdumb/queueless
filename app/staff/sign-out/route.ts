import type { NextRequest } from 'next/server'
import { endSession } from '@/lib/auth'

/** True when the form was sent from a page of this site. Browsers always say where a cross-site post came from. */
function fromThisSite(request: NextRequest): boolean {
  const origin = request.headers.get('origin')
  const site = request.headers.get('sec-fetch-site')
  if (!origin) return site ? site === 'same-origin' : true
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

/**
 * Signing out. It is a plain form post answered with a redirect, so the browser loads a whole new page
 * and drops everything it was holding from the staff pages.
 */
export async function POST(request: NextRequest) {
  if (!fromThisSite(request)) return new Response('This form can only be sent from the site itself.', { status: 403 })
  await endSession()
  return new Response(null, { status: 303, headers: { Location: '/' } })
}
