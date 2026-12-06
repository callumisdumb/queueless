/**
 * What people and staff do, from start to finish. These run twice: with JavaScript and without it.
 */
import fs from 'node:fs'
import { WHO, enterDetails, errorSummary, expect, resetDemo, signIn, success, test } from './fixtures'
import { OPEN_DIR } from './settings'

test.beforeEach(async ({ page }) => {
  await resetDemo(page)
})

test('the start page explains the service and leads to the details page', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Check your social care assessment request')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your social care assessment request')
  await expect(page.getByText('What this service does not show')).toBeVisible()
  await page.getByRole('button', { name: 'Start now' }).click()
  await expect(page).toHaveURL(/\/check$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enter your reference number and date of birth')
})

test('mistakes are listed at the top and by each field, and what was typed is kept', async ({ page }) => {
  await page.goto('/check')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page).toHaveTitle(/^Error: Enter your reference number and date of birth/)
  await expect(errorSummary(page).getByRole('link')).toHaveText(['Enter your reference number', 'Enter your date of birth'])
  await expect(page.locator('#ref-error')).toContainText('Enter your reference number')

  await page.getByLabel('Reference number').fill('k7mr 4qxa')
  await page.getByLabel('Month').fill('3')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(errorSummary(page).getByRole('link')).toHaveText(['Date of birth must include a day and year'])
  await expect(page.getByLabel('Reference number')).toHaveValue('k7mr 4qxa')
  await expect(page.getByLabel('Month')).toHaveValue('3')
  await expect(page.locator('#dob-day')).toHaveClass(/govuk-input--error/)
  await expect(page.locator('#dob-month')).not.toHaveClass(/govuk-input--error/)
  await expect(page).toHaveURL(/\/check$/)

  await errorSummary(page).getByRole('link').click()
  await expect(page).toHaveURL(/#dob-day$/)
})

test('a reference in the wrong format is caught before anything is looked up', async ({ page }) => {
  await enterDetails(page, { ...WHO.assessed, shown: 'TQ6V 2MY9' })
  await expect(errorSummary(page)).toContainText('Enter your reference number as it is shown on your letter')
})

test('wrong details do not say which part was wrong', async ({ page }) => {
  await enterDetails(page, { ...WHO.assessed, day: '10' })
  await expect(errorSummary(page)).toContainText('We could not find a request that matches this reference number and date of birth')
  await expect(page.locator('#ref-error')).toContainText('We could not find a request')
  await expect(page.locator('#dob-error')).toHaveCount(0)
})

test('the right details show the request, and signing out ends it', async ({ page }) => {
  await signIn(page, WHO.waiting)
  await expect(page).toHaveTitle('You are on the waiting list for an assessment - Check your social care assessment request')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You are on the waiting list for an assessment')
  await expect(page.locator('.govuk-summary-list')).toContainText('Time waited so far')
  await expect(page.locator('.app-progress li')).toHaveCount(5)
  await expect(page.locator('.app-progress li').nth(2)).toContainText('Next step')
  await expect(page.getByRole('region', { name: 'Important' })).toContainText('Tell us if you still need an assessment')

  await page.getByRole('navigation', { name: 'Menu' }).getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You have signed out')
  await page.goto('/status')
  await expect(page).toHaveURL(/\/check$/)
})

test('answering the question about still needing an assessment', async ({ page }) => {
  await signIn(page, WHO.waiting)
  await page.getByRole('link', { name: 'Answer the question' }).click()
  await page.getByRole('button', { name: 'Send answer' }).click()
  await expect(errorSummary(page)).toContainText('Select yes if you still need an assessment')

  await page.getByLabel('No', { exact: true }).check()
  await page.getByRole('button', { name: 'Send answer' }).click()
  await expect(page).toHaveURL(/\/status\?sent=checkin-no/)
  await expect(success(page)).toContainText('Answer sent')
  await expect(success(page)).toContainText('We will close your request')
  await expect(page.getByRole('region', { name: 'Important' })).toHaveCount(0)
  await expect(page.getByRole('table')).toContainText('You no longer need an assessment')

  /* The answer is in the case system, on the person's record. */
  await page.goto(`/case-system/${WHO.waiting.id}`)
  await expect(page.locator('.app-cs-held')).toContainText('Answered no')
  await expect(page.locator('#messages ~ .app-word').first()).toContainText('No longer needs an assessment')

  /* The question has gone, so there is nothing more to answer. */
  await signIn(page, WHO.waiting)
  await page.goto('/status/still-needed')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('You do not need to answer anything at the moment')
})

test('telling the team about a change, which goes to the case system and is not kept here', async ({ page }) => {
  const words = `My carer has moved away, ${Date.now()}.`
  await signIn(page, WHO.booked)
  await page.getByRole('link', { name: 'Tell us about a change' }).click()
  await page.getByLabel('What has changed?').fill(words)
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(errorSummary(page)).toContainText('Select yes if you want us to phone you about this')
  await expect(page.getByLabel('What has changed?')).toHaveValue(words)
  await expect(page).toHaveURL(/\/status\/changed$/)

  await page.getByRole('radio', { name: 'Yes' }).check()
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(success(page)).toContainText('Message sent')
  await expect(page.getByRole('table')).toContainText('Something has changed')
  await expect(page.locator('main')).not.toContainText(words)

  await page.goto(`/case-system/${WHO.booked.id}`)
  await expect(page.getByText(words)).toBeVisible()
  await expect(page.locator('#messages ~ .app-word').first()).toContainText('Wants a phone call')

  /* Queueless's own files do not hold the words, even as deleted data. */
  const files = ['queueless.db', 'queueless.db-wal'].map((f) => `${OPEN_DIR}/${f}`).filter((f) => fs.existsSync(f))
  for (const file of files) expect(fs.readFileSync(file).toString('latin1'), file).not.toContain(words)
})

test('a message that is too long is turned back with the words kept', async ({ page }) => {
  await signIn(page, WHO.booked)
  await page.goto('/status/changed')
  const long = 'This is far too long. '.repeat(30)
  await page.getByLabel('What has changed?').fill(long)
  await page.getByRole('radio', { name: 'No' }).check()
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(errorSummary(page)).toContainText('What has changed must be 500 characters or fewer')
  await expect(page.getByLabel('What has changed?')).toHaveValue(long.trim())
})

test('asking to close a request', async ({ page }) => {
  await signIn(page, WHO.answered)
  await page.getByRole('link', { name: 'Tell us you no longer need an assessment' }).click()
  await page.getByLabel('Why do you no longer need an assessment? (optional)').fill('My family are helping now.')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(success(page)).toContainText('We will close your request')
  await expect(page.getByRole('table')).toContainText('You asked us to close your request')
})

test('a booked assessment shows the date, the time and how it will happen', async ({ page }) => {
  await signIn(page, WHO.booked)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your assessment is booked')
  await expect(page.locator('.govuk-summary-list')).toContainText(/\w+day \d+ \w+ \d{4} at 2pm, at your home/)
  await expect(page.getByText('You can have someone with you')).toBeVisible()
})

test('a closed request says why, says when the page goes, and takes no more messages', async ({ page }) => {
  await signIn(page, WHO.closed)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your request is closed')
  await expect(page.getByText('You told us you no longer need an assessment.')).toBeVisible()
  await expect(page.getByText(/This page will be removed on \d+ \w+ \d{4}\./)).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tell us about a change' })).toHaveCount(0)
  await page.goto('/status/changed')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your request is closed')
})

test('moving a request on in the case system changes what the person sees, and sends a text', async ({ page }) => {
  await page.goto(`/case-system/${WHO.allocated.id}`)
  const day = new Date(Date.now() + 9 * 86_400_000).toISOString().slice(0, 10)
  await page.getByLabel('Book the assessment').fill(`${day}T10:30`)
  await page.getByRole('radio', { name: 'By phone' }).check()
  await page.getByRole('button', { name: 'Book', exact: true }).click()
  await expect(success(page)).toContainText('Assessment booked')
  await expect(page.locator('.app-sms').first()).toContainText('your assessment is on')
  await expect(page.locator('.app-sms').first()).toContainText('at 10:30am')
  await expect(page.locator('.app-cs-sent')).toContainText('phone')

  await signIn(page, WHO.allocated)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your assessment is booked')
  await expect(page.locator('.govuk-summary-list')).toContainText('at 10:30am, by phone')
})

test('a new referral gets a first text and starts at the beginning', async ({ page }) => {
  await page.goto('/case-system')
  await page.getByRole('button', { name: 'Add a made-up referral' }).click()
  await expect(success(page)).toContainText('Made-up referral added')
  await expect(page.locator('.app-sms').first()).toContainText('we have your request for an assessment')
  await expect(page.locator('.app-cs-sent')).toContainText('received')
})

test('staff can record an answer taken by phone, and the question goes away', async ({ page }) => {
  await page.goto(`/case-system/${WHO.waiting.id}`)
  await page.getByRole('button', { name: 'Still needs one' }).click()
  await expect(success(page)).toContainText('Answer recorded')
  await expect(page.locator('.app-cs-sent')).toContainText(/checkin\s*none/)
  await signIn(page, WHO.waiting)
  await expect(page.getByRole('region', { name: 'Important' })).toHaveCount(0)
})
