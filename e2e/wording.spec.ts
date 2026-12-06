/**
 * Changing the wording, as a member of staff would, and seeing it on the public pages straight away.
 * Runs with and without JavaScript. Every test puts the wording back afterwards.
 */
import { type Page } from '@playwright/test'
import { errorSummary, expect, success, test } from './fixtures'

async function restoreAll(page: Page) {
  await page.goto('/staff/wording')
  const all = page.getByText('Put every line back to the original wording')
  if (await all.count()) {
    await all.click()
    await page.getByRole('button', { name: 'Put every line back' }).click()
    await expect(success(page)).toContainText('Every line is back to the original wording.')
  }
}

test.beforeEach(async ({ page }) => restoreAll(page))
test.afterEach(async ({ page }) => restoreAll(page))

test('a changed line is live on the public pages straight away, and can be put back', async ({ page }) => {
  await page.goto('/staff/wording?g=team')
  await page.getByLabel('Phone').fill('01632 960 777')
  await page.getByRole('button', { name: 'Save Phone' }).click()
  await expect(success(page)).toContainText('Wording saved')
  await expect(page.locator('#w-team\\.phone')).toContainText('Changed')

  await page.goto('/')
  await expect(page.getByText('Telephone: 01632 960 777')).toBeVisible()
  await page.goto('/contact')
  await expect(page.getByText('Telephone: 01632 960 777')).toBeVisible()

  await page.goto('/staff/wording?g=team')
  await page.getByRole('button', { name: 'Use the original for Phone' }).click()
  await expect(success(page)).toContainText('The original wording is back')
  await page.goto('/')
  await expect(page.getByText('Telephone: 01632 960 418')).toBeVisible()
})

test('a line that loses a marker the page fills in is turned back, with the draft kept', async ({ page }) => {
  await page.goto('/staff/wording?g=status')
  const field = page.getByLabel('Caption', { exact: true })
  await field.fill('Your reference')
  await page.getByRole('button', { name: 'Save Caption', exact: true }).click()
  await expect(errorSummary(page)).toContainText('Keep {ref} in the wording')
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Your reference')
  await expect(page).toHaveTitle(/^Error: Wording/)
})

test('text messages show their length and how many texts they take', async ({ page }) => {
  await page.goto('/staff/wording?g=texts')
  await expect(page.locator('#w-sms\\.booked')).toContainText('so it is sent as 1 text')
  await page.getByLabel('Booked').fill(`{team}: your assessment is on {date} at {time}. ${'More words to make this text long. '.repeat(4)}`)
  await page.getByRole('button', { name: 'Save Booked' }).click()
  await expect(page.locator('#w-sms\\.booked')).toContainText('so it is sent as 2 texts')
})

test('house style advice appears when a line breaks it, without stopping the save', async ({ page }) => {
  await page.goto('/staff/wording?g=shared')
  await page.getByLabel('Urgent').fill('Please click here if you can’t wait!')
  await page.getByRole('button', { name: 'Save Urgent' }).click()
  await expect(success(page)).toContainText('Wording saved')
  const advice = page.locator('#w-urgent .govuk-inset-text')
  await expect(advice).toContainText('Leave out "please".')
  await expect(advice).toContainText('Write "select" instead of "click".')
  await expect(advice).toContainText('in full')
})

test('search finds lines across every group', async ({ page }) => {
  await page.goto('/staff/wording')
  await page.getByLabel('Search the wording').fill('999')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Lines with "999"' })).toBeVisible()
  await expect(page.locator('.app-word')).not.toHaveCount(0)
  const values = await page.locator('.app-word textarea').evaluateAll((fields) => fields.map((f) => (f as HTMLTextAreaElement).value))
  for (const text of values) expect(text).toContain('999')
})
