import type { NextRequest } from 'next/server'
import { loadOne } from '@/lib/data'
import { cleanRef } from '@/lib/rules'

/**
 * Where the "Find my request" form goes. It answers with a real redirect: to the tracker when the reference
 * matches someone, or back to the form with what was typed when it does not. A real redirect works in every
 * browser, with or without JavaScript.
 */
export async function GET(request: NextRequest) {
  const typed = (request.nextUrl.searchParams.get('ref') || '').slice(0, 20)
  const ref = cleanRef(typed)
  const found = ref ? (await loadOne(ref)).c : null
  const to = found ? `/t/${found.ref}` : `/?ref=${encodeURIComponent(typed)}`
  return new Response(null, { status: 303, headers: { Location: to, 'Cache-Control': 'no-store' } })
}
