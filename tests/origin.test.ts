import { describe, expect, it } from 'vitest'
import { allowedHosts, hostAllowed, isLoopback, originTrusted } from '@/lib/origin'

const headers = (h: Record<string, string>) => new Headers(h)

describe('trusted hosts from QUEUELESS_ALLOWED_ORIGINS', () => {
  it('are tidied the way the browser shows a host', () => {
    expect(allowedHosts(' https://Preview.Example.org/path, *.tunnel.example  localhost:3999 ')).toEqual(['preview.example.org', '*.tunnel.example', 'localhost:3999'])
    expect(allowedHosts(undefined)).toEqual([])
  })

  it('match the way Next.js matches them', () => {
    expect(hostAllowed('preview.example.org', ['preview.example.org'])).toBe(true)
    expect(hostAllowed('preview.example.org:8443', ['preview.example.org'])).toBe(false)
    expect(hostAllowed('app.example.org', ['*.example.org'])).toBe(true)
    expect(hostAllowed('example.org', ['*.example.org'])).toBe(false)
    expect(hostAllowed('a.b.example.org', ['*.example.org'])).toBe(false)
    expect(hostAllowed('a.b.example.org', ['**.example.org'])).toBe(true)
    expect(hostAllowed('example.org', ['**.example.org'])).toBe(false)
    expect(hostAllowed('app.example.org:8443', ['*.example.org:8443'])).toBe(true)
    expect(hostAllowed('anything.org', ['*'])).toBe(false)
  })
})

describe('an address on the machine itself', () => {
  it('is localhost, 127.x.x.x or [::1], on any port, and nothing that only looks like them', () => {
    for (const host of ['localhost', 'localhost:3999', '127.0.0.1:3000', '127.1.2.3', '[::1]:3000']) expect(isLoopback(host), host).toBe(true)
    for (const host of ['localhost.evil.example', '127.0.0.1.evil.example', 'example.org', '10.0.0.1:3000']) expect(isLoopback(host), host).toBe(false)
  })
})

describe('a form post', () => {
  it('goes ahead from the same host the server sees, or the host a proxy passes on', () => {
    expect(originTrusted(headers({ origin: 'http://localhost:3000', host: 'localhost:3000' }), false)).toBe(true)
    expect(originTrusted(headers({ origin: 'https://check.example.org', host: '10.0.0.5:3000', 'x-forwarded-host': 'check.example.org' }), false)).toBe(true)
  })

  it('is turned away from another site, with no origin, or with an origin of "null"', () => {
    expect(originTrusted(headers({ origin: 'https://evil.example', host: 'check.example.org' }), false)).toBe(false)
    expect(originTrusted(headers({ host: 'check.example.org' }), false)).toBe(false)
    expect(originTrusted(headers({ origin: 'null', host: 'check.example.org' }), false)).toBe(false)
  })

  it('goes ahead through a local preview or proxy on a developer machine, and nowhere else', () => {
    const local = headers({ origin: 'http://localhost:3999', host: 'localhost:3000' })
    expect(originTrusted(local, true)).toBe(true)
    expect(originTrusted(local, false)).toBe(false)
    expect(originTrusted(headers({ origin: 'https://evil.example', host: 'localhost:3000' }), true)).toBe(false)
  })

  it('goes ahead in GitHub Codespaces while developing, with the browser on localhost and the tunnel reporting the codespace', () => {
    const codespace = 'shiny-example-abc123-3000.app.github.dev'
    for (const host of ['localhost:3000', codespace]) {
      const forwarded = headers({ origin: 'http://localhost:3000', host, 'x-forwarded-host': codespace })
      expect(originTrusted(forwarded, true), host).toBe(true)
      expect(originTrusted(forwarded, false), host).toBe(false)
    }
    expect(originTrusted(headers({ origin: `https://${codespace}`, host: 'localhost:3000', 'x-forwarded-host': codespace }), false)).toBe(true)
    expect(originTrusted(headers({ origin: 'https://evil.example', host: 'localhost:3000', 'x-forwarded-host': codespace }), true)).toBe(false)
  })

  it('goes ahead while developing when the page matches the Host header but a proxy reports another host', () => {
    const proxied = headers({ origin: 'https://preview.example', host: 'preview.example', 'x-forwarded-host': 'internal.example' })
    expect(originTrusted(proxied, true)).toBe(true)
    expect(originTrusted(proxied, false)).toBe(false)
  })

  it('goes ahead from a host listed in QUEUELESS_ALLOWED_ORIGINS', () => {
    const before = process.env.QUEUELESS_ALLOWED_ORIGINS
    process.env.QUEUELESS_ALLOWED_ORIGINS = 'preview.example'
    try {
      expect(originTrusted(headers({ origin: 'https://preview.example', host: 'localhost:3000' }), false)).toBe(true)
    } finally {
      process.env.QUEUELESS_ALLOWED_ORIGINS = before
    }
  })
})
