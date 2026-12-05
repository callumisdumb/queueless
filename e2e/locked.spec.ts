/**
 * The staff pages with a passcode set. These run against a second copy of the app.
 */
import { type Page, request as api } from '@playwright/test'
import { WHO, actionField, expect, test } from './fixtures'
import { LOCKED_URL, TEST_PASSCODE } from './settings'

async function signIn(page: Page, passcode = TEST_PASSCODE) {
  await page.getByLabel('Passcode').fill(passcode)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test('people who are waiting never need to sign in', async ({ page }) => {
  await page.goto(`/t/${WHO.onTheList}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
  await page.getByText('About this demo').click()
  await expect(page.getByRole('button', { name: 'Reset the demo data' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Staff side' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Change the wording on this page' })).toHaveCount(0)
})

for (const path of ['/staff', '/link', '/wording', `/staff?case=${WHO.changed}`]) {
  test(`${path} asks for the passcode first, then carries on to where the person was going`, async ({ page }) => {
    await page.goto(path)
    await expect(page).toHaveURL(/\/staff\/sign-in\?next=/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff sign-in')
    expect(await page.evaluate(() => document.documentElement.innerHTML.includes('Agnes Drummore'))).toBe(false)

    await signIn(page)
    await expect(page).toHaveURL(new RegExp(`^${LOCKED_URL}${path.replace('?', '\\?')}$`))
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where is my assessment?')
  })
}

test('a wrong passcode is refused', async ({ page }) => {
  await page.goto('/staff')
  await signIn(page, 'not-the-passcode')
  await expect(page.locator('.notice.bad')).toHaveText('That passcode is not right.')
  await expect(page).toHaveURL(/\/staff\/sign-in/)
})

test('the right passcode opens the page that was asked for, and signing out locks it again', async ({ page }) => {
  await page.goto('/wording')
  await signIn(page)
  await expect(page).toHaveURL(/\/wording$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wording')

  await page.goto('/staff')
  await expect(page.locator('.qrow')).toHaveCount(12)
  const cookie = (await page.context().cookies()).find((c) => c.name === 'ql_staff')
  expect(cookie?.httpOnly).toBe(true)
  expect(cookie?.sameSite).toBe('Lax')

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/staff\/sign-in/)
})

test('after signing out, the back button does not bring the queue back', async ({ page }) => {
  await page.goto('/staff')
  await signIn(page)
  await page.getByRole('link', { name: /^Agnes Drummore/ }).click()
  await expect(page.locator('#record')).toContainText('Phone 07700 900163')
  await page.getByRole('link', { name: /^Link/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Link to the case system')

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where is my assessment?')
  expect(await page.evaluate(() => document.documentElement.innerHTML.includes('07700 900163'))).toBe(false)

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff sign-in')
  await expect(page.locator('.qrow')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.innerHTML.includes('Agnes Drummore'))).toBe(false)
})

test('a staff page left open stops showing records once the sign-in has run out', async ({ page, context }) => {
  await page.clock.install()
  await page.goto(`/staff?case=${WHO.changed}`)
  await signIn(page)
  await expect(page.locator('#record')).toContainText('Agnes Drummore')
  await page.reload()
  await expect(page.locator('#record')).toContainText('Agnes Drummore')

  await context.clearCookies() // the same as the sign-in running out
  await expect(async () => {
    await page.clock.fastForward(31_000)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff sign-in', { timeout: 1_500 })
  }).toPass({ timeout: 20_000 })
  /* Not on screen, and not anywhere else in the page either. The page reloads itself once to make sure, so ask until it settles. */
  await expect
    .poll(() => page.evaluate(() => document.documentElement.innerHTML.includes('Agnes Drummore')).catch(() => true))
    .toBe(false)
  await expect(page.getByLabel('Passcode')).toBeVisible()
})

test('signing out cannot be triggered from another website', async ({ page }) => {
  await page.goto('/staff')
  await signIn(page)
  const response = await page.request.post('/staff/sign-out', { headers: { Origin: 'https://attacker.example' }, maxRedirects: 0 })
  expect(response.status()).toBe(403)
  await page.goto('/staff')
  await expect(page.locator('.qrow')).toHaveCount(12)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('a staff form cannot be used by someone who is not signed in', async ({ page }) => {
  await page.goto(`/staff?case=${WHO.onTheList}`)
  await signIn(page)
  await expect(page.locator('#record')).toContainText('Moira Kennoway')
  /* The field is only in a form that arrived as HTML from the server, so load the page afresh before reading it. */
  await page.reload()
  const field = await actionField(page.locator('form:has(#s-note)'))

  const stranger = await api.newContext({ baseURL: LOCKED_URL })
  const response = await stranger.post(`/staff?case=${WHO.onTheList}`, {
    multipart: { [field]: '', ref: WHO.onTheList, note: 'Written by someone who never signed in.' },
    headers: { Origin: LOCKED_URL },
    maxRedirects: 0,
  })
  expect(response.status()).toBe(303)
  expect(response.headers().location).toContain('/staff/sign-in')
  await stranger.dispose()

  await page.reload()
  await expect(page.locator('#record')).not.toContainText('Written by someone who never signed in.')
})

test('a tampered sign-in cookie is not accepted', async ({ page, context }) => {
  const expires = Date.now() + 3_600_000
  await context.addCookies([{ name: 'ql_staff', value: `${expires}.not-a-real-signature`, url: LOCKED_URL }])
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/staff\/sign-in/)
})

test('sign-in only ever sends people on to a page inside the site', async ({ page }) => {
  await page.goto('/staff/sign-in?next=https://attacker.example/')
  await signIn(page)
  await expect(page).toHaveURL(new RegExp(`^${LOCKED_URL}/staff$`))
})

test('an address for a staff page answers with a real redirect, not a page that redirects itself', async ({ request }) => {
  for (const path of ['/staff', '/link', '/wording', `/staff?case=${WHO.changed}`]) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(307)
    expect(response.headers().location, path).toContain(`/staff/sign-in?next=${encodeURIComponent(path)}`)
    expect(await response.text(), path).not.toContain('Agnes Drummore')
  }
})

test.describe('with JavaScript switched off', () => {
  test.use({ javaScriptEnabled: false })

  test('staff can still sign in, work and sign out', async ({ page }) => {
    await page.goto(`/staff?case=${WHO.onTheList}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff sign-in')
    await signIn(page, 'not-the-passcode')
    await expect(page.locator('.notice.bad')).toHaveText('That passcode is not right.')
    await signIn(page)

    await expect(page.locator('#record')).toContainText('Moira Kennoway')
    await page.locator('#s-note').fill('Signed in without JavaScript.')
    await page.getByRole('button', { name: 'Add note' }).click()
    await expect(page.locator('.notice')).toHaveText('Note added.')

    await page.goto('/staff/sign-in')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff queue')

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where is my assessment?')
    await page.goto('/link')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff sign-in')
  })
})

test('five wrong tries lock that caller out, even with the right passcode', async ({ page }) => {
  /* A made-up address for this test alone, so its lock-out does not catch the other tests, or a second try of this one. */
  const address = `203.0.113.${10 + test.info().retry}`
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': address })

  await page.goto('/staff')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff sign-in')
  const field = await actionField(page.locator('form:has(#passcode)'))
  const guess = (passcode: string) =>
    page.request.post('/staff/sign-in', {
      multipart: { [field]: '', next: '/staff', passcode },
      headers: { Origin: LOCKED_URL, 'x-forwarded-for': address },
      maxRedirects: 0,
    })

  for (let tries = 0; tries < 5; tries++) {
    const response = await guess(`wrong-guess-${tries}`)
    expect(response.headers().location).toContain('err=wrong')
  }
  expect((await guess('wrong-guess-5')).headers().location).toContain('err=locked')
  expect((await guess(TEST_PASSCODE)).headers().location).toContain('err=locked')

  await signIn(page)
  await expect(page.locator('.notice.bad')).toHaveText('Too many tries. Wait ten minutes and try again.')
  const response = await page.request.get('/staff', { headers: { 'x-forwarded-for': address }, maxRedirects: 0 })
  expect(response.status()).toBe(307)
})
