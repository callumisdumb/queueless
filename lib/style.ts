/**
 * House style checks, taken from the GOV.UK style guide and the NHS content style guide.
 * The tests run them over every line of wording and every page in content/pages, and the Wording page
 * shows them to staff as advice when a line they write breaks one. They never stop a line being saved.
 */
const NEGATIVE_CONTRACTIONS = /\b(can|don|won|isn|aren|doesn|didn|couldn|shouldn|wouldn|haven|hasn|weren|wasn|mustn|needn)['’]t\b/i
const KNOWN_CAPITALS = new Set(['NHS', 'GP', 'BSL', 'SPSO', 'ICO', 'UK', 'GDPR', 'WCAG', 'HTML', 'CSS', 'API', 'SMS', 'HMAC', 'URL', 'JAWS', 'NVDA', 'AA', 'GOV', 'DPA', 'EHRC', 'EASS', 'SQLITE', 'PDF', 'CIS', 'DPIA', 'HTTPS', 'ID'])

const words = (sentence: string) => sentence.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w))

/** Splits text into sentences, ignoring links, list markers and the dots inside web and email addresses. */
export function sentences(text: string): string[] {
  const plain = text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'link')
    .replace(/\S+@\S+\.\S+/g, 'email')
    .replace(/\b(\w+)\.(example|scot|uk|org|com)\b/g, 'site')
  return plain
    .split(/(?<=[.?!:])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function styleNotes(text: string): string[] {
  const notes: string[] = []
  if (/[–—]/.test(text)) notes.push('Leave out dashes. Use "to" for a range, or a full stop or comma.')
  if (NEGATIVE_CONTRACTIONS.test(text)) notes.push('Write "cannot", "do not" and similar in full. Some people find contractions harder to read.')
  if (/\bplease\b/i.test(text)) notes.push('Leave out "please".')
  if (/\bclick/i.test(text)) notes.push('Write "select" instead of "click".')
  if (/\b(e\.g\.|eg|i\.e\.|ie|etc)\b/i.test(text)) notes.push('Write "for example" or "such as" instead of eg, ie or etc.')
  if (/&/.test(text.replace(/\[[^\]]*\]\([^)]*\)/g, ''))) notes.push('Write "and" instead of "&".')
  if (/!/.test(text)) notes.push('Leave out exclamation marks.')
  if (/\b\d{1,2}[:.]00\s?(am|pm)\b|\b(a\.m\.|p\.m\.)/i.test(text)) notes.push('Write times like 9am or 5:30pm.')
  if (/\b\d{1,2}(st|nd|rd|th)\b/i.test(text)) notes.push('Write dates without st, nd, rd or th.')
  if (/\blog ?in\b|\blog ?on\b/i.test(text)) notes.push('Write "sign in" instead of "log in".')
  const shouty = [...text.replace(/\{\w+\}/g, '').matchAll(/\b[A-Z]{4,}\b/g)].map((m) => m[0]).filter((w) => !KNOWN_CAPITALS.has(w))
  if (shouty.length) notes.push(`Avoid capitals for emphasis: ${[...new Set(shouty)].join(', ')}.`)
  for (const s of sentences(text)) {
    const n = words(s).length
    if (n > 25) notes.push(`A sentence has ${n} words. Aim for 25 or fewer: "${s.slice(0, 60)}..."`)
  }
  return notes
}
