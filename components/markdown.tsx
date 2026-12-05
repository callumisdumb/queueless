/**
 * Shows a page written in content/pages, such as the privacy notice, with GOV.UK styles.
 *
 * Only a few kinds of line are understood, which is all these pages need:
 *   # Title, ## Heading, ### Smaller heading
 *   - a bulleted list item
 *   1. a numbered list item
 *   | a | table | row |, with the first row as the headings
 *   [words](https://address) for a link
 *   {team}, {org}, {phone}, {hours}, {email}, {service} and {retention}, filled in from the wording
 * Everything else is a paragraph. Nothing in the file is treated as HTML.
 */
import fs from 'node:fs'
import path from 'node:path'
import type { ReactNode } from 'react'
import { fill, type Vars } from '@/lib/wording'
import { Words } from './govuk'

export type Block =
  | { kind: 'h1' | 'h2' | 'h3' | 'p'; text: string }
  | { kind: 'ul' | 'ol'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] }

/** Reads a page. A private provider gets the "-private" version of a page where there is one, such as the privacy notice. */
export function readPage(name: 'privacy' | 'cookies' | 'accessibility' | 'about', forSector: 'public' | 'private' = 'public'): string {
  const dir = path.join(process.cwd(), 'content', 'pages')
  const own = path.join(dir, `${name}-private.md`)
  return fs.readFileSync(forSector === 'private' && fs.existsSync(own) ? own : path.join(dir, `${name}.md`), 'utf8')
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim())

export function parse(source: string, vars: Vars): Block[] {
  const blocks: Block[] = []
  const para: string[] = []
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
    para.length = 0
  }
  for (const raw of source.split('\n')) {
    const line = fill(raw.trimEnd(), vars)
    const heading = /^(#{1,3}) (.+)$/.exec(line)
    const bullet = /^- (.+)$/.exec(line)
    const numbered = /^\d+\. (.+)$/.exec(line)
    const last = blocks[blocks.length - 1]
    if (!line.trim()) flush()
    else if (heading) {
      flush()
      blocks.push({ kind: (['h1', 'h2', 'h3'] as const)[heading[1].length - 1], text: heading[2] })
    } else if (bullet || numbered) {
      flush()
      const kind = bullet ? 'ul' : 'ol'
      const text = (bullet ?? numbered)![1]
      if (last && last.kind === kind) last.items.push(text)
      else blocks.push({ kind, items: [text] })
    } else if (line.startsWith('|')) {
      flush()
      if (/^\|[\s|:-]+\|$/.test(line.trim())) continue
      if (last && last.kind === 'table') last.rows.push(cells(line))
      else blocks.push({ kind: 'table', head: cells(line), rows: [] })
    } else para.push(line.trim())
  }
  flush()
  return blocks
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export function titleOf(blocks: Block[]): string {
  const first = blocks.find((b) => b.kind === 'h1')
  return first && 'text' in first ? first.text : ''
}

export function Markdown({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i): ReactNode => {
        switch (b.kind) {
          case 'h1':
            return (
              <h1 className="govuk-heading-l" key={i}>
                {b.text}
              </h1>
            )
          case 'h2':
            return (
              <h2 className="govuk-heading-m" id={slug(b.text)} key={i}>
                {b.text}
              </h2>
            )
          case 'h3':
            return (
              <h3 className="govuk-heading-s" key={i}>
                {b.text}
              </h3>
            )
          case 'p':
            return (
              <p className="govuk-body" key={i}>
                <Words text={b.text} />
              </p>
            )
          case 'ul':
          case 'ol': {
            const items = b.items.map((item, j) => (
              <li key={j}>
                <Words text={item} />
              </li>
            ))
            return b.kind === 'ul' ? (
              <ul className="govuk-list govuk-list--bullet" key={i}>
                {items}
              </ul>
            ) : (
              <ol className="govuk-list govuk-list--number" key={i}>
                {items}
              </ol>
            )
          }
          case 'table':
            /* A table can be wider than a small screen, so it scrolls on its own and the page does not. */
            return (
              <div className="app-table-scroll" role="region" aria-label={b.head.join(', ')} tabIndex={0} key={i}>
              <table className="govuk-table">
                <thead className="govuk-table__head">
                  <tr className="govuk-table__row">
                    {b.head.map((h, j) => (
                      <th scope="col" className="govuk-table__header" key={j}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="govuk-table__body">
                  {b.rows.map((row, j) => (
                    <tr className="govuk-table__row" key={j}>
                      {row.map((cell, k) => (
                        <td className="govuk-table__cell" key={k}>
                          <Words text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )
        }
      })}
    </>
  )
}
