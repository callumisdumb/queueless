/**
 * Demo mode off and set up for a private care provider, as a real provider would run it:
 * no made-up people, no demo case system, its own look and the private-provider wording.
 */
import { enterDetails, errorSummary, expect, expect404, test } from './fixtures'
import { TEST_PASSCODE } from './settings'

test('there are no test details and no prototype banner', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Test details for this prototype')).toHaveCount(0)
  await expect(page.locator('.govuk-phase-banner')).toHaveCount(0)
})

test('nobody can be found, because no case system is connected', async ({ page }) => {
  await enterDetails(page, { shown: 'K7MR 4QXA', day: '14', month: '3', year: '1948' })
  await expect(errorSummary(page)).toContainText('We could not find a request')
})

test('the demo case system does not exist, and the connection page says nothing is connected', async ({ page, problems }) => {
  await page.goto('/staff/sign-in')
  await page.getByLabel('Passcode').fill(TEST_PASSCODE)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff pages')
  await expect(page.getByRole('link', { name: 'Demo case system' })).toHaveCount(0)
  const response = await page.goto('/case-system')
  expect(response?.status()).toBe(404)
  expect404(problems, '/case-system')
  await page.goto('/staff/connection')
  await expect(page.locator('.govuk-summary-list').first()).toContainText('No case system is connected')
})

test('a private provider gets its own look, in its own colour', async ({ page, request }) => {
  const css = await (await request.get('/theme.css')).text()
  expect(css).toContain('--govuk-brand-colour:#5b2a86')
  expect(css).toContain('--app-font')
  await page.goto('/')
  const header = page.locator('.app-header')
  await expect(header).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(header).toHaveCSS('border-bottom-color', 'rgb(91, 42, 134)')
  await expect(page.getByRole('button', { name: 'Start now' })).toHaveCSS('background-color', 'rgb(91, 42, 134)')
  await expect(page.locator('body')).toHaveCSS('font-family', /system-ui/)
})

test('a private provider gets its own wording, such as where complaints go', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.app-header')).toContainText('Strathmarrow Home Care Ltd')
  await page.goto('/contact')
  await expect(page.getByText(/You can also complain to the Care Inspectorate/)).toBeVisible()
  await expect(page.getByText('Scottish Public Services Ombudsman')).toHaveCount(0)
  await page.goto('/privacy')
  await expect(page.getByText(/Article 6\(1\)\(b\)/)).toBeVisible()
})

test('forms work from a host listed in QUEUELESS_ALLOWED_ORIGINS, and from nowhere else', async ({ page, request }) => {
  await page.goto('/check')
  const field = await page.locator('form').first().locator('input[name^="$ACTION_ID_"]').first().getAttribute('name')
  expect(field).toBeTruthy()
  const send = (origin: string) =>
    request.post('/check', {
      multipart: { [field!]: '', ref: 'K7MR 4QXA', 'dob-day': '14', 'dob-month': '3', 'dob-year': '1948' },
      headers: { origin },
      maxRedirects: 0,
    })
  /* From the listed host, the form is handled: here it goes back to the page, because no case system is connected. */
  expect((await send('https://preview.example')).status()).toBe(303)
  /* From anywhere else, Next.js refuses it. */
  expect((await send('https://evil.example')).status()).toBeGreaterThanOrEqual(400)

  const signOut = (origin: string) => request.post('/sign-out', { headers: { origin }, maxRedirects: 0 })
  expect((await signOut('https://preview.example')).status()).toBe(303)
  expect((await signOut('https://evil.example')).status()).toBe(403)
})
