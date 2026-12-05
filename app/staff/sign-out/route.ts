import { type NextRequest, NextResponse } from 'next/server'
import { FLASH_COOKIE } from '@/lib/flash'
import { sameOrigin } from '@/lib/origin'
import { STAFF_COOKIE } from '@/lib/session'

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new NextResponse('Forbidden', { status: 403 })
  const response = new NextResponse(null, { status: 303, headers: { Location: '/staff/sign-in?out=1' } })
  response.cookies.delete(STAFF_COOKIE)
  response.cookies.delete(FLASH_COOKIE)
  return response
}

export function GET() {
  return new NextResponse(null, { status: 303, headers: { Location: '/staff' } })
}
