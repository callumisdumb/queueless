/**
 * The protections every page carries, checked from the outside.
 */
import { WHO, actionField, expect, notice, openRecord, resetDemo, test } from './fixtures'
import { OPEN_URL } from './settings'

test.beforeEach(async ({ page }) => {
  await resetDemo(page)
})

test('every page carries the security headers', async ({ request }) => {
  for (const path of ['/', `/t/${WHO.onTheList}`, '/staff', '/link', '/wording', '/standards', '/no-such-page']) {
    const response = await request.get(path)
    const headers = response.headers()
    const policy = headers['content-security-policy'] ?? ''
    expect(policy, path).toContain("default-src 'self'")
    expect(policy, path).toMatch(/script-src 'self' 'nonce-[\w+/=-]+' 'strict-dynamic'(;|$)/)
    expect(policy, path).toMatch(/style-src 'self' 'nonce-[\w+/=-]+'(;|$)/)
    expect(policy, path).toContain("frame-ancestors 'none'")
    expect(policy, path).toContain("form-action 'self'")
    expect(policy, path).not.toContain('unsafe-inline')
    expect(policy, path).not.toContain('unsafe-eval')
    expect(headers['x-content-type-options'], path).toBe('nosniff')
    expect(headers['x-frame-options'], path).toBe('DENY')
    expect(headers['referrer-policy'], path).toBe('same-origin')
    expect(headers['cross-origin-opener-policy'], path).toBe('same-origin')
    expect(headers['strict-transport-security'], path).toBe('max-age=31536000')
    expect(headers['x-powered-by'], path).toBeUndefined()
  }
})

test('each page gets a fresh one-time code, and every script on it carries that code', async ({ request }) => {
  const seen = new Set<string>()
  for (const path of ['/', `/t/${WHO.onTheList}`, '/staff', '/wording']) {
    const response = await request.get(path)
    const nonce = /'nonce-([^']+)'/.exec(response.headers()['content-security-policy'] ?? '')?.[1] ?? ''
    expect(nonce.length, path).toBeGreaterThan(20)
    expect(seen.has(nonce), 'a code is never reused').toBe(false)
    seen.add(nonce)

    const html = await response.text()
    const scripts = html.match(/<script\b[^>]*>/g) ?? []
    expect(scripts.length, path).toBeGreaterThan(0)
    for (const tag of scripts) expect(tag, path).toContain(`nonce="${nonce}"`)
    expect(html, `${path} has no inline styles`).not.toMatch(/\sstyle="/)
    expect(html, `${path} has no inline event handlers`).not.toMatch(/\son[a-z]+="/)
  }
})

test('the built-in image resizer will not process anything', async ({ request }) => {
  for (const url of ['/favicon.ico', '/icon.svg', 'https://example.com/picture.png']) {
    const response = await request.get(`/_next/image?url=${encodeURIComponent(url)}&w=64&q=75`)
    expect(response.status(), url).toBe(400)
  }
})

test('search engines are told to stay away', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text()
  expect(robots).toMatch(/User-Agent: \*\s+Disallow: \//i)
  const html = await (await request.get('/')).text()
  expect(html).toMatch(/<meta name="robots" content="noindex[^"]*"/)
})

test('a form posted from another website is refused, and the same form posted from this one works', async ({ page, request }) => {
  await page.goto(`/t/${WHO.onTheList}`)
  const field = await actionField(page.locator('.checkin form'))
  const form = { [field]: '', ref: WHO.onTheList }

  const hostile = await request.post(`/t/${WHO.onTheList}`, { multipart: form, headers: { Origin: 'https://attacker.example' }, maxRedirects: 0 })
  expect(hostile.status(), 'a cross-site post is turned away').toBeGreaterThanOrEqual(400)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Quick check. Do you still need this?' })).toBeVisible()

  const own = await request.post(`/t/${WHO.onTheList}`, { multipart: form, headers: { Origin: OPEN_URL }, maxRedirects: 0 })
  expect(own.status()).toBe(303)
  expect(own.headers().location).toContain(`/t/${WHO.onTheList}?done=checkin`)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Quick check. Do you still need this?' })).toHaveCount(0)
})

test('what people type is shown as text, never run as code', async ({ page }) => {
  const nasty = '<img src=x onerror="document.title=\'hacked\'"><script>document.title="hacked"</script>'
  await page.goto(`/t/${WHO.onTheList}/change`)
  await page.getByLabel('Anything you want to add (optional)').fill(nasty)
  await page.getByRole('button', { name: 'Send update' }).click()
  await expect(notice(page)).toHaveText('Update sent to the team.')

  const record = await openRecord(page, WHO.onTheList)
  await expect(record.locator('blockquote')).toHaveText(nasty)
  await expect(record.locator('blockquote img, blockquote script')).toHaveCount(0)
  await expect(page).toHaveTitle('Staff queue - Queueless')

  await record.locator('#s-msg').fill(nasty)
  await record.getByRole('button', { name: 'Post update' }).click()
  await page.goto(`/t/${WHO.onTheList}`)
  await expect(page.locator('.updates li').first()).toContainText(nasty)
  await expect(page.locator('.updates img')).toHaveCount(0)
  await expect(page).toHaveTitle('Your request - Queueless')
})

test('an address that does not exist gets a proper not-found page', async ({ page, problems }) => {
  const response = await page.goto('/no-such-page')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("We can't find that page")
  problems.length = 0 // the browser logs the 404 itself, which is expected here
})

test('a reference in an address is cleaned before it is used', async ({ page }) => {
  await page.goto('/t/ql-7h3k')
  await expect(page.locator('.ticket-stub')).toContainText('QL-7H3K')
  await page.goto('/staff?case=%3Cscript%3E')
  await expect(page.locator('#record')).toContainText('Pick someone from the queue to open their record.')
})
