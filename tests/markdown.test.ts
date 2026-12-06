import { describe, expect, it } from 'vitest'
import { parse, titleOf } from '@/components/markdown'

describe('pages written in content/pages', () => {
  const blocks = parse(
    ['# Title for {team}', '', 'A paragraph', 'that wraps.', '', '## Heading', '- one', '- two', '', '1. first', '2. second', '', '| A | B |', '| --- | --- |', '| x | y |', '', '<script>alert(1)</script>'].join('\n'),
    { team: 'The Team' },
  )

  it('understands headings, paragraphs, lists and tables', () => {
    expect(blocks).toEqual([
      { kind: 'h1', text: 'Title for The Team' },
      { kind: 'p', text: 'A paragraph that wraps.' },
      { kind: 'h2', text: 'Heading' },
      { kind: 'ul', items: ['one', 'two'] },
      { kind: 'ol', items: ['first', 'second'] },
      { kind: 'table', head: ['A', 'B'], rows: [['x', 'y']] },
      { kind: 'p', text: '<script>alert(1)</script>' },
    ])
    expect(titleOf(blocks)).toBe('Title for The Team')
  })
})
