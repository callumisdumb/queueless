import { type NextRequest, NextResponse } from 'next/server'
import { FLASH_COOKIE } from '@/lib/flash'
import { sameOrigin } from '@/lib/origin'
import { PERSON_COOKIE } from '@/lib/session'

/**
 * Signing out is a form post, so a link on another site cannot sign anyone out.
 * The redirect is written as a path, so the browser stays on the address it used, whatever the server calls itself.
 */
export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new NextResponse('Forbidden', { status: 403 })
  const response = new NextResponse(null, { status: 303, headers: { Location: '/signed-out' } })
  response.cookies.delete(PERSON_COOKIE)
  response.cookies.delete(FLASH_COOKIE)
  return response
}

export function GET() {
  return new NextResponse(null, { status: 303, headers: { Location: '/' } })
}
