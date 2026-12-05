import fs from 'node:fs'
import path from 'node:path'
import { connection } from 'next/server'
import { brandColour, sector } from '@/lib/sector'

/**
 * The organisation's own look, read when the page is requested, so one build can serve any organisation.
 * Every page links to it after the main stylesheet. It sets the brand colour and, for a private provider,
 * adds the private-provider look. It is a stylesheet from this site, so the content security policy allows it.
 */
export async function GET() {
  await connection()
  const parts = [`:root{--govuk-brand-colour:${brandColour()}}`]
  if (sector() === 'private') parts.push(fs.readFileSync(path.join(process.cwd(), 'app', 'private.css'), 'utf8'))
  return new Response(parts.join('\n'), {
    headers: { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' },
  })
}
