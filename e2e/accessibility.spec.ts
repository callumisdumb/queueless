/**
 * Automated accessibility checks with axe, against WCAG 2.2 A and AA, on every kind of page and state,
 * plus checks axe cannot make: small screens, the keyboard, and focus after an error.
 */
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { WHO, errorSummary, expect, expect404, resetDemo, signIn, test } from './fixtures'
import { OPEN_URL } from './settings'

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage({ baseURL: OPEN_URL })
  await resetDemo(page)
  await page.close()
})

/*
 * The "region" best-practice rule is left out on purpose. GOV.UK places the phase banner and the back link outside
 * the landmarks, so that the skip link jumps past them, and this service follows that guidance.
 */
async function axe(page: Page, label: string) {
  await expect(page).toHaveTitle(/\S/)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).disableRules(['region']).analyze()
  const found = results.violations.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.help}`)
  expect(found).toEqual([])
}

const PUBLIC = ['/', '/check', '/check/locked', '/signed-out', '/signed-out?timeout=1', '/contact', '/accessibility', '/privacy', '/cookies', '/about', '/no-such-page']
const STAFF = ['/staff', '/staff/wording', '/staff/wording?g=texts', '/staff/connection', '/staff/sign-in', '/case-system', `/case-system/${WHO.waiting.id}`, `/case-system/${WHO.booked.id}`]

test('public pages', async ({ page, problems }) => {
  for (const path of PUBLIC) {
    await page.goto(path)
    await axe(page, path)
  }
  expect404(problems, '/no-such-page')
})

test('request pages at every stage', async ({ page }) => {
  for (const p of [WHO.waiting, WHO.booked, WHO.received, WHO.allocated, WHO.assessed, WHO.closed, WHO.answered]) {
    await signIn(page, p)
    await axe(page, `status for ${p.name}`)
  }
  await signIn(page, WHO.waiting)
  for (const path of ['/status/still-needed', '/status/changed', '/status/no-longer-needed']) {
    await page.goto(path)
    await axe(page, path)
  }
})

test('pages showing errors', async ({ page }) => {
  await page.goto('/check')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(errorSummary(page)).toBeVisible()
  await axe(page, '/check with errors')

  await signIn(page, WHO.waiting)
  await page.goto('/status/changed')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(errorSummary(page)).toBeVisible()
  await axe(page, '/status/changed with errors')

  await page.goto('/status/still-needed')
  await page.getByRole('button', { name: 'Send answer' }).click()
  await expect(errorSummary(page)).toBeVisible()
  await axe(page, '/status/still-needed with errors')
})

test('staff pages and the demo case system', async ({ page }) => {
  for (const path of STAFF) {
    await page.goto(path)
    await axe(page, path)
  }
})

test('the error summary takes focus, so screen readers announce it', async ({ page }) => {
  await page.goto('/check')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(errorSummary(page)).toBeFocused()
})

test('the first thing the keyboard reaches is the skip link, and it moves to the content', async ({ page }) => {
  await page.goto('/check')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
})

test('pages fit a 320 pixel wide screen without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const fits = async (label: string) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(wide, label).toBeLessThanOrEqual(320)
  }
  for (const path of ['/', '/check', '/contact', '/privacy', '/cookies']) {
    await page.goto(path)
    await fits(path)
  }
  await signIn(page, WHO.booked)
  await fits('/status')
  await page.goto('/status/changed')
  await fits('/status/changed')
})

test('the character count tells people how many characters are left', async ({ page }) => {
  await signIn(page, WHO.booked)
  await page.goto('/status/changed')
  await page.getByLabel('What has changed?').fill('Twelve chars')
  await expect(page.locator('.govuk-character-count__message[aria-hidden="true"]')).toHaveText('You have 488 characters remaining')
  await expect(page.locator('.govuk-character-count__sr-status')).toHaveText('You have 488 characters remaining')
})
