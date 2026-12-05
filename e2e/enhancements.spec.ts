/**
 * What JavaScript adds when it is there. None of it is needed to use the site.
 */
import { WHO, expect, notice, openRecord, resetDemo, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await resetDemo(page)
})

test('scripts are running in this set of tests', async ({ page }) => {
  await page.goto('/')
  await expect.poll(() => page.evaluate(() => 'next' in window)).toBe(true)
})

test('an open tracker picks up news from the team without being reloaded', async ({ page, browser }) => {
  await page.clock.install()
  await page.goto(`/t/${WHO.onTheList}`)
  await expect(page.locator('.updates')).not.toContainText('Update from the team')

  const context = await browser.newContext()
  const staff = await context.newPage()
  const record = await openRecord(staff, WHO.onTheList)
  await record.locator('#s-msg').fill('We have a cancellation on Thursday. A worker will phone you.')
  await record.getByRole('button', { name: 'Post update' }).click()
  await expect(notice(staff)).toHaveText('Update posted.')
  await context.close()

  await expect(async () => {
    await page.clock.fastForward(31_000)
    await expect(page.locator('.updates li').first()).toContainText('We have a cancellation on Thursday.', { timeout: 1_500 })
  }).toPass({ timeout: 15_000 })
})

test('a page that has been left is taken out of the document, not just hidden', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /^Moira Kennoway/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
  await page.getByRole('link', { name: 'Tell us something has changed' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What has changed?')
  await page.getByRole('link', { name: 'Go back' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")

  /* Counted in the raw document, hidden or not. One page on screen means one main area and one of each id. */
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('main').length)).toBe(1)
  await expect.poll(() => page.evaluate(() => document.querySelectorAll('#main').length)).toBe(1)
  expect(await page.evaluate(() => document.body.innerText.includes('What has changed?'))).toBe(false)
})

test('going back shows the record as it is now, not as it was', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByRole('link', { name: /^Moira Kennoway/ }).click()
  await expect(page.locator('.updates')).not.toContainText('Update from the team')
  await page.getByRole('link', { name: 'Tell us something has changed' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What has changed?')

  const context = await browser.newContext()
  const staff = await context.newPage()
  const record = await openRecord(staff, WHO.onTheList)
  await record.locator('#s-msg').fill('Your visit is now booked. Look out for a text.')
  await record.getByRole('button', { name: 'Post update' }).click()
  await expect(notice(staff)).toHaveText('Update posted.')
  await context.close()

  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
  await expect(page.locator('.updates li').first()).toContainText('Your visit is now booked. Look out for a text.')
})
