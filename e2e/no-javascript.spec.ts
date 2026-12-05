/**
 * Checks that only make sense with JavaScript switched off. The journeys and the wording tests
 * also run in this mode, so this file only adds proof that scripts really are not running.
 */
import { WHO, expect, notice, resetDemo, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await resetDemo(page)
})

test('scripts are not running, and a form still gets its answer', async ({ page }) => {
  await page.goto(`/t/${WHO.onTheList}`)
  /* Next.js announces itself on the page as soon as its script runs. Here it never does. */
  expect(await page.evaluate(() => 'next' in window)).toBe(false)

  await page.getByRole('button', { name: 'Yes, I still need it' }).click()
  await expect(notice(page)).toHaveText('Thanks. You stay on the list.')
  await expect(page).toHaveURL(/\/t\/QL-7H3K\?done=checkin&at=\d+$/)
  expect(await page.evaluate(() => 'next' in window)).toBe(false)
})

for (const [name, path, heading] of [
  ['the finder', '/', 'Where is my assessment?'],
  ['a tracker', `/t/${WHO.booked}`, /^Your assessment is on /],
  ['the change form', `/t/${WHO.booked}/change`, 'What has changed?'],
  ['the get-ready form', `/t/${WHO.booked}/ready`, 'Get ready for your visit'],
  ['the staff queue', '/staff', 'Staff queue'],
  ['the link page', '/link', 'Link to the case system'],
  ['the wording page', '/wording', 'Wording'],
  ['the standards page', '/standards', 'Standards and policy'],
] as const) {
  test(`${name} arrives whole, with nothing left for a script to fill in`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading)
    await expect(page.locator('main')).toBeVisible()
    /* React marks content it means to move into place later with hidden blocks and templates. None should be waiting. */
    await expect(page.locator('main template, div[hidden][id^="S:"]')).toHaveCount(0)
  })
}
