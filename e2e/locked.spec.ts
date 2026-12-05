/**
 * The staff pages with a passcode set, as they would be for any real use.
 */
import { errorSummary, expect, success, test } from './fixtures'
import { TEST_PASSCODE } from './settings'

test('staff pages and the demo case system send people to sign in', async ({ page }) => {
  for (const path of ['/staff', '/staff/wording', '/staff/connection', '/case-system', '/case-system/SM104211']) {
    await page.goto(path)
    await expect(page, path).toHaveURL(new RegExp(`/staff/sign-in\\?next=${encodeURIComponent(path).replace(/[/]/g, '\\%2F')}$`))
  }
})

test('the public pages stay open', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your social care assessment request')
})

test('a wrong or missing passcode is turned away, and the right one opens the page asked for', async ({ page }) => {
  await page.goto('/staff/wording')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(errorSummary(page)).toContainText('Enter the passcode')
  await page.getByLabel('Passcode').fill('wrong')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(errorSummary(page)).toContainText('Enter the correct passcode')
  await page.getByLabel('Passcode').fill(TEST_PASSCODE)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/staff\/wording$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wording')

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(success(page)).toContainText('You have signed out of the staff pages')
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/staff\/sign-in/)
})

test('5 wrong passcodes lock that address out for 10 minutes', async ({ page }) => {
  for (let i = 0; i < 5; i++) {
    await page.goto('/staff/sign-in')
    await page.getByLabel('Passcode').fill(`wrong-${i}`)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(errorSummary(page)).toBeVisible()
  }
  await page.getByLabel('Passcode').fill(TEST_PASSCODE)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(errorSummary(page)).toContainText('Try again in 10 minutes')
})

test('the staff forms check the sign-in themselves, not only the pages', async ({ page, request }) => {
  await page.goto('/staff/sign-in')
  await page.getByLabel('Passcode').fill(TEST_PASSCODE)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/staff$/)
  await page.goto('/staff/wording?g=team')
  const form = page.locator('#w-team\\.phone form')
  const field = await form.locator('input[name^="$ACTION_ID_"]').first().getAttribute('name')
  expect(field).toBeTruthy()
  /* The same form, sent without the staff cookie, changes nothing. */
  const response = await request.post('/staff/wording', {
    multipart: { [field!]: '', key: 'team.phone', value: '01632 960 123', g: 'team' },
    headers: { origin: new URL(page.url()).origin },
    maxRedirects: 0,
  })
  expect([303, 307, 200]).toContain(response.status())
  await page.goto('/')
  await expect(page.getByText('Telephone: 01632 960 418')).toBeVisible()
})
