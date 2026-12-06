/**
 * What must never be shown, who may see what, and how the pages defend themselves.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import { ALL, WHO, enterDetails, expect, resetDemo, signIn, test } from './fixtures'
import { OPEN_DIR, OPEN_URL } from './settings'

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage({ baseURL: OPEN_URL })
  await resetDemo(page)
  await page.close()
})

/** The ways a date of birth might be written on a page. */
function dobShapes(dob: string): string[] {
  const [y, m, d] = dob.split('-').map(Number)
  const month = new Date(Date.UTC(y, m - 1, d)).toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' })
  return [dob, `${d} ${month} ${y}`, `${d}/${m}/${y}`, `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`]
}

test('the request pages show nothing the case system keeps private', async ({ page }) => {
  for (const p of ALL) {
    if (p === WHO.noTexts) continue
    await signIn(page, p)
    const pages = ['/status', '/status/changed', '/status/no-longer-needed', '/status/still-needed']
    for (const path of pages) {
      await page.goto(path)
      const html = await page.content()
      const secrets = [p.name, p.name.split(' ')[1], p.seed.phone, p.seed.address, p.seed.need, p.seed.referredBy, p.id, ...dobShapes(p.seed.dob), ...(p.seed.worker ? [p.seed.worker] : [])]
      for (const secret of secrets) expect(html.includes(secret), `${p.name} on ${path}: ${secret}`).toBe(false)
      expect(await page.locator('body').innerText(), `${p.name} on ${path}`).not.toMatch(/priority|eligib|risk rating/i)
    }
  }
})

test('the request pages need the details to be entered first', async ({ page }) => {
  for (const path of ['/status', '/status/changed', '/status/still-needed', '/status/no-longer-needed']) {
    await page.goto(path)
    await expect(page, path).toHaveURL(/\/check$/)
  }
})

test('a made-up or changed sign-in cookie gets nothing', async ({ page, context }) => {
  const exp = Date.now() + 600_000
  await context.addCookies([{ name: 'ql_person', value: `${WHO.waiting.ref}.${exp}.bm90LWEtcmVhbC1zaWduYXR1cmU`, url: OPEN_URL }])
  await page.goto('/status')
  await expect(page).toHaveURL(/\/check$/)
})

/** Makes a sign-in cookie the way the server does, using the key file the test server wrote. */
function cookieFor(ref: string, expires: number): string {
  const raw = fs.readFileSync(`${OPEN_DIR}/.queueless-secret`, 'utf8').trim()
  const key = crypto.createHash('sha256').update(`queueless:${raw}`).digest()
  const sig = crypto.createHmac('sha256', key).update(`person:${ref}.${expires}`).digest('base64url')
  return `${ref}.${expires}.${sig}`
}

test('after 20 minutes without use, people are told they were signed out', async ({ page, context }) => {
  await context.addCookies([{ name: 'ql_person', value: cookieFor(WHO.booked.ref, Date.now() - 1000), url: OPEN_URL }])
  await page.goto('/status')
  await expect(page).toHaveURL(/\/signed-out\?timeout=1$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('For your security, we signed you out')
  expect((await context.cookies()).find((c) => c.name === 'ql_person')).toBeUndefined()
})

test('a cookie made with the right key works, which proves the test above is testing the expiry', async ({ page, context }) => {
  await context.addCookies([{ name: 'ql_person', value: cookieFor(WHO.booked.ref, Date.now() + 60_000), url: OPEN_URL }])
  await page.goto('/status')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your assessment is booked')
})

test('every request page starts the 20 minutes again, and the cookies cannot be read by scripts', async ({ page, context }) => {
  await signIn(page, WHO.booked)
  const first = (await context.cookies()).find((c) => c.name === 'ql_person')!
  expect(first.httpOnly).toBe(true)
  expect(first.sameSite).toBe('Strict')
  await page.waitForTimeout(1100)
  await page.goto('/status/changed')
  const second = (await context.cookies()).find((c) => c.name === 'ql_person')!
  expect(Number(second.value.split('.')[1])).toBeGreaterThan(Number(first.value.split('.')[1]))
  expect(await page.evaluate(() => document.cookie)).not.toContain('ql_person')
})

test('a reference is locked for an hour after 5 wrong dates of birth, whoever tries next', async ({ page }) => {
  const agnes = WHO.noTexts
  /* Agnes was born on the 3rd, so days from the 10th on are always wrong. */
  for (let i = 10; i <= 13; i++) {
    await enterDetails(page, { ...agnes, day: String(i) })
    await expect(page.locator('.govuk-error-summary')).toBeVisible()
  }
  await expect(page.locator('.govuk-inset-text')).toContainText('You can try 1 more time')
  await enterDetails(page, { ...agnes, day: '14' })
  await expect(page).toHaveURL(/\/check\/locked$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You need to wait before you try again')

  await page.setExtraHTTPHeaders({ 'x-forwarded-for': '10.200.200.200' })
  await enterDetails(page, agnes)
  await expect(page).toHaveURL(/\/check\/locked$/)
})

test('nothing typed into a form ends up in a web address', async ({ page }) => {
  await enterDetails(page, { ...WHO.booked, day: '1' })
  expect(page.url()).toBe(`${OPEN_URL}/check`)
  await signIn(page, WHO.booked)
  await page.goto('/status/changed')
  await page.getByLabel('What has changed?').fill('Private words about my health')
  await page.getByRole('button', { name: 'Send message' }).click()
  expect(page.url()).toBe(`${OPEN_URL}/status/changed`)
})

test('signing out cannot be started from another site', async ({ request }) => {
  const response = await request.post('/sign-out', { headers: { origin: 'https://evil.example' }, maxRedirects: 0 })
  expect(response.status()).toBe(403)
  const staff = await request.post('/staff/sign-out', { headers: { origin: 'https://evil.example' }, maxRedirects: 0 })
  expect(staff.status()).toBe(403)
})

test('pages carry strict security headers and are kept out of search engines and caches', async ({ page }) => {
  await signIn(page, WHO.booked)
  const response = await page.goto('/status')
  const headers = response!.headers()
  expect(headers['content-security-policy']).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/)
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'")
  expect(headers['content-security-policy']).toContain("form-action 'self'")
  expect(headers['content-security-policy']).not.toContain('unsafe-inline')
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['referrer-policy']).toBe('same-origin')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['cache-control']).toContain('no-store')
  expect(headers['x-powered-by']).toBeUndefined()
  expect(await page.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute('content'))).toBe('noindex, nofollow')
})

test('a public body gets the GOV.UK Design System look, with its own colour and no private-provider styles', async ({ page, request }) => {
  const css = await (await request.get('/theme.css')).text()
  expect(css).toContain('--govuk-brand-colour:#106165')
  expect(css).not.toContain('--app-font')
  await page.goto('/')
  await expect(page.locator('.app-header')).toHaveCSS('background-color', 'rgb(16, 97, 101)')
  /* None of the GOV.UK brand: no crown, no GOV.UK name in the header, no GDS Transport typeface. */
  await expect(page.locator('.app-header')).not.toContainText('GOV.UK')
  await expect(page.locator('body')).not.toHaveCSS('font-family', /GDS Transport/)
  expect(await page.content()).not.toContain('govuk-crest')
})

test('the demo case system is a separate store: the Queueless file holds no names', async () => {
  const bytes = ['queueless.db', 'queueless.db-wal']
    .map((f) => `${OPEN_DIR}/${f}`)
    .filter((f) => fs.existsSync(f))
    .map((f) => fs.readFileSync(f).toString('latin1'))
    .join('')
  for (const p of ALL) {
    expect(bytes.includes(p.name), p.name).toBe(false)
    expect(bytes.includes(p.seed.phone), p.seed.phone).toBe(false)
    expect(bytes.includes(p.seed.dob), p.seed.dob).toBe(false)
  }
})
