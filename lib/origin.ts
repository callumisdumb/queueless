/**
 * Is a form post coming from a page on this site?
 *
 * The browser sends an Origin header with every post. It must name the same host the server sees, or a host the
 * service has been told to trust. Next.js makes this check for every server action, and the sign-out routes make
 * it themselves. Both use the same rules, set out here.
 *
 * QUEUELESS_ALLOWED_ORIGINS lists extra hosts to trust, separated by commas: the address shown in the browser when
 * the service sits behind a proxy, tunnel or preview pane that does not pass that address on. Write each one the
 * way the browser shows it, without https://, such as `check.example.org`, `preview.example.org:8443` or
 * `*.example.org` for every subdomain. A port cannot be wildcarded.
 *
 * While developing (NODE_ENV=development only), two more cases are trusted, so local previews work without
 * setting anything:
 * - a page open at an address on the developer's own machine (localhost, 127.x.x.x or [::1], any port), whatever
 *   host a proxy or tunnel reports. GitHub Codespaces and VS Code port forwarding do this: the browser is on
 *   localhost:3000, but the tunnel tells the server the codespace's own address.
 * - a page whose address matches the Host header, when a proxy reports a different X-Forwarded-Host.
 * A production server never trusts either. There, list the browser's address in QUEUELESS_ALLOWED_ORIGINS.
 */

/** The hosts to trust, from QUEUELESS_ALLOWED_ORIGINS, tidied: lower case, with any https:// and path taken off. */
export function allowedHosts(raw = process.env.QUEUELESS_ALLOWED_ORIGINS): string[] {
  return (raw || '')
    .split(/[\s,]+/)
    .map((entry) =>
      entry
        .trim()
        .toLowerCase()
        .replace(/^[a-z]+:\/\//, '')
        .replace(/\/.*$/, ''),
    )
    .filter(Boolean)
}

/** Matches a host against one entry, where `*` stands for one part of the name and a leading `**` for one or more. */
function matches(host: string, entry: string): boolean {
  if (host === entry) return true
  if (!entry.includes('*')) return false
  const [entryName, entryPort] = entry.split(/:(?=\d+$)/)
  const [hostName, hostPort] = host.split(/:(?=\d+$)/)
  if ((entryPort || '') !== (hostPort || '')) return false
  const want = entryName.split('.')
  const got = hostName.split('.')
  if (want.length === 1) return false
  if (want[0] === '**') return got.length > want.length - 1 && want.slice(1).join('.') === got.slice(-(want.length - 1)).join('.')
  if (got.length !== want.length) return false
  return want.every((part, i) => (part === '*' ? got[i].length > 0 : part === got[i]))
}

export const hostAllowed = (host: string, allowed: string[]): boolean => allowed.some((entry) => matches(host.toLowerCase(), entry))

/** localhost, 127.x.x.x or [::1], on any port. */
export const isLoopback = (host: string) => /^(localhost|127(\.\d{1,3}){3}|\[::1\])(:\d+)?$/i.test(host)

/** The host part of an Origin header, or null when there is none or it is "null". */
export function originHost(origin: string | null): string | null {
  if (!origin || origin === 'null') return null
  try {
    return new URL(origin).host.toLowerCase()
  } catch {
    return null
  }
}

/** The host the server sees: X-Forwarded-Host when a proxy sets it, otherwise Host. This is what Next.js compares. */
export const seenHost = (headers: Headers) => (headers.get('x-forwarded-host') || headers.get('host') || '').split(',')[0].trim().toLowerCase()

/** True when Next.js would let the post through by itself: the same host, or one listed in QUEUELESS_ALLOWED_ORIGINS. */
export const matchesServer = (from: string, headers: Headers) => from === seenHost(headers) || hostAllowed(from, allowedHosts())

/** The two extra cases allowed while developing. See the note at the top of this file. */
export const trustedWhileDeveloping = (from: string, headers: Headers) =>
  isLoopback(from) || from === (headers.get('host') || '').trim().toLowerCase()

/**
 * True when a post may go ahead. A post with no Origin is turned away here, because every browser sends one
 * with a form post.
 */
export function originTrusted(headers: Headers, development = process.env.NODE_ENV === 'development'): boolean {
  const from = originHost(headers.get('origin'))
  if (!from) return false
  if (matchesServer(from, headers)) return true
  return development && trustedWhileDeveloping(from, headers)
}

/** For route handlers, such as sign-out. */
export const sameOrigin = (request: { headers: Headers }) => originTrusted(request.headers)
