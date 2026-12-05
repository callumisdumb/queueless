/**
 * Changing the words without touching code. Runs with JavaScript and without.
 */
import wording from '../content/wording.json'
import { WHO, expect, notice, openRecord, resetDemo, test } from './fixtures'
import type { Page } from '@playwright/test'

/** The box for one line of wording. Keys have dots in them, so the id is matched as an attribute. */
const box = (page: Page, key: string) => page.locator(`[id="f-${key}"]`)
const line = (page: Page, key: string) => page.locator(`[id="w-${key}"]`)

async function putEverythingBack(page: Page) {
  await page.goto('/wording')
  const restore = page.locator('#restore-all')
  if (await restore.count()) {
    await restore.locator('summary').click()
    await restore.getByRole('button', { name: 'Put everything back' }).click()
    await expect(notice(page)).toHaveText('All wording is back to the original.')
  }
}

test.beforeEach(async ({ page }) => {
  await resetDemo(page)
  await putEverythingBack(page)
})

test.afterEach(async ({ page }) => {
  await putEverythingBack(page)
})

test('a change saved on the Wording page is live straight away, and can be put back', async ({ page }) => {
  await page.goto('/wording?g=shared')
  await box(page, 'find.title').fill('Track my assessment')
  await line(page, 'find.title').getByRole('button', { name: /^Save/ }).click()

  await expect(notice(page)).toHaveText('Wording saved. It is live now.')
  await expect(line(page, 'find.title').locator('.changed')).toHaveText('Changed')
  await expect(line(page, 'find.title').locator('.was')).toHaveText('Original: Where is my assessment?')
  await expect(page.locator('#w-count')).toContainText('1 has been changed.')

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Track my assessment')

  await page.goto('/wording?g=shared')
  await line(page, 'find.title').getByRole('button', { name: /^Use the original/ }).click()
  await expect(notice(page)).toHaveText('Back to the original wording.')
  await expect(box(page, 'find.title')).toHaveValue('Where is my assessment?')
  await expect(line(page, 'find.title').locator('.changed')).toHaveCount(0)
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where is my assessment?')
})

test('a change that would break a line is refused, and what was typed is kept', async ({ page }) => {
  await page.goto('/wording?g=ticket')
  await box(page, 'ticket.hello').fill('Hello there.')
  await line(page, 'ticket.hello').getByRole('button', { name: /^Save/ }).click()

  await expect(page.locator('[id="e-ticket.hello"]')).toHaveText('Keep {first} and {need} in the text. The page fills it in.')
  await expect(box(page, 'ticket.hello')).toHaveValue('Hello there.')
  await expect(box(page, 'ticket.hello')).toHaveAttribute('aria-invalid', 'true')

  await box(page, 'ticket.hello').fill('   ')
  await line(page, 'ticket.hello').getByRole('button', { name: /^Save/ }).click()
  await expect(page.locator('[id="e-ticket.hello"]')).toHaveText('Write something. A line cannot be left empty.')

  await box(page, 'ticket.hello').fill('<b>Hello {first}</b>. {need}.')
  await line(page, 'ticket.hello').getByRole('button', { name: /^Save/ }).click()
  await expect(page.locator('[id="e-ticket.hello"]')).toHaveText('Leave out the < and > signs.')

  await page.goto(`/t/${WHO.onTheList}`)
  await expect(page.locator('.ticket-hello')).toHaveText('Hello Moira. Help with washing and meals after a fall.')
})

test('each line shows how it reads once the page has filled it in', async ({ page }) => {
  await page.goto('/wording?g=texts')
  const booked = line(page, 'sms.booked')
  await expect(booked.locator('.eg')).toContainText('Your assessment is booked for Fri 11 Dec at 2:00pm with Kirsty Balfour.')
  await expect(booked).toContainText('Filled in by the page: {assessor}, {link}, {when}')
  await expect(booked).toContainText('sent as 1 text.')
})

test('a text message can be reworded, and the next one sent uses the new words', async ({ page }) => {
  await page.goto('/wording?g=texts')
  await box(page, 'sms.checkin').fill('Queueless: Are you still waiting for an assessment? Please tell us here: {link}')
  await line(page, 'sms.checkin').getByRole('button', { name: /^Save/ }).click()
  await expect(notice(page)).toHaveText('Wording saved. It is live now.')
  await expect(line(page, 'sms.checkin').locator('.eg')).toContainText('Are you still waiting for an assessment? Please tell us here: queueless.example/t/QL-7H3K')

  const record = await openRecord(page, WHO.assigned)
  await record.getByRole('button', { name: 'Send a check-in text' }).click()
  await expect(notice(page)).toHaveText('Check-in sent. It is a pretend text.')

  await page.goto(`/t/${WHO.assigned}`)
  await page.getByText(/^Texts we have sent you/).click()
  await expect(page.locator('.sms').first()).toContainText(`Are you still waiting for an assessment? Please tell us here: queueless.example/t/${WHO.assigned}`)
})

test('the team phone number changes everywhere at once', async ({ page }) => {
  await page.goto('/wording?g=team')
  await box(page, 'team.phone').fill('01632 960999')
  await line(page, 'team.phone').getByRole('button', { name: /^Save/ }).click()
  await expect(notice(page)).toHaveText('Wording saved. It is live now.')

  await page.goto('/')
  await expect(page.locator('main .hint').last()).toContainText('01632 960999')
  await page.goto(`/t/${WHO.started}`)
  await expect(page.locator('.ticket-next')).toHaveText('If anything needs changing, call 01632 960999.')
  await expect(page.locator('section[aria-labelledby="h-call"]')).toContainText('01632 960999')
  await expect(page.locator('section[aria-labelledby="h-call"]')).not.toContainText('01632 960141')
})

test('a line can be found by a word in it', async ({ page }) => {
  const expected = Object.entries(wording).filter(([key, text]) => `${key} ${text}`.toLowerCase().includes('999')).length
  expect(expected).toBeGreaterThan(1)

  await page.goto('/wording')
  await page.getByRole('searchbox', { name: 'Find a line by a word in it' }).fill('999')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.locator('#w-count')).toContainText(`Showing ${expected} of ${Object.keys(wording).length} lines.`)
  await expect(page.locator('.word')).toHaveCount(expected)

  await page.getByRole('searchbox', { name: 'Find a line by a word in it' }).fill('zzzz-not-a-word')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.locator('main')).toContainText('No lines match that. Try a different word.')
})

test('a link in the wording only works when it is written the safe way', async ({ page }) => {
  await page.goto('/wording?g=tracker')
  await box(page, 'help.carer').fill('Carers can get support. See [the carers page](javascript:alert(1)).')
  await line(page, 'help.carer').getByRole('button', { name: /^Save/ }).click()
  await expect(page.locator('[id="e-help.carer"]')).toHaveText('Write a link as [words](https://address). The address must start with https://.')

  await box(page, 'help.carer').fill('Carers can get support. See [the carers page](https://www.careinfoscotland.scot/topics/support-for-carers/).')
  await line(page, 'help.carer').getByRole('button', { name: /^Save/ }).click()
  await expect(notice(page)).toHaveText('Wording saved. It is live now.')

  await page.goto(`/t/${WHO.onTheList}`)
  await page.getByText('Help while you wait').click()
  await expect(page.getByRole('link', { name: 'the carers page' })).toHaveAttribute('href', 'https://www.careinfoscotland.scot/topics/support-for-carers/')
})

test('a page the public sees links straight to the wording used on it', async ({ page }) => {
  await page.goto(`/t/${WHO.onTheList}/change`)
  await page.getByRole('link', { name: 'Change the wording on this page' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Telling the team something has changed' })).toBeVisible()
  await expect(box(page, 'change.title')).toHaveValue('What has changed?')
})

test('the demo notes and the skip link are lines like any other', async ({ page }) => {
  await page.goto('/wording?g=shared')
  await expect(box(page, 'skip')).toHaveValue('Skip to the main content')
  await box(page, 'about.title').fill('What is real here')
  await line(page, 'about.title').getByRole('button', { name: /^Save/ }).click()
  await expect(notice(page)).toHaveText('Wording saved. It is live now.')

  await page.goto('/')
  await page.getByText('What is real here').click()
  await expect(page.locator('footer.about')).toContainText('Pretend: the people, Strathmarrow Health and Social Care Partnership')
  await expect(page.getByRole('link', { name: 'Public Health Scotland figures' })).toBeVisible()
})
