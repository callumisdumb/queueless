/**
 * Builds the stylesheets.
 *
 * app/main.css comes from styles/main.scss: GOV.UK Frontend with the organisation's brand and our own styles.
 * app/private.css comes from styles/private.scss: the private-provider look, served by /theme.css when it is wanted.
 *
 * GOV.UK Frontend still carries one old Internet Explorer trick, a media query ending "(min-width: 0\0)".
 * Sass turns the "\0" into a replacement character, which modern CSS tools warn about. Modern browsers
 * ignore those blocks anyway, so this script takes them out after compiling.
 */
import { writeFileSync } from 'node:fs'
import * as sass from 'sass'

function dropOddBlocks(css) {
  let out = css.replace(/^﻿/, '')
  for (;;) {
    const odd = out.indexOf('�')
    if (odd < 0) return out
    const start = out.lastIndexOf('@media', odd)
    const open = out.indexOf('{', odd)
    if (start < 0 || open < 0) throw new Error('Unexpected character in the compiled CSS')
    let depth = 0
    let end = open
    for (; end < out.length; end++) {
      if (out[end] === '{') depth++
      else if (out[end] === '}' && --depth === 0) break
    }
    out = out.slice(0, start) + out.slice(end + 1)
  }
}

for (const [from, to] of [
  ['styles/main.scss', 'app/main.css'],
  ['styles/private.scss', 'app/private.css'],
]) {
  const { css } = sass.compile(from, { style: 'compressed', importers: [new sass.NodePackageImporter()], quietDeps: true })
  const out = dropOddBlocks(css)
  writeFileSync(to, out)
  console.log(`${to} written, ${Math.max(1, Math.round(out.length / 1024))} KB`)
}
