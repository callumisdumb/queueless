import crypto from 'node:crypto'
import { type Locator, type Page, test as base, expect } from '@playwright/test'
import { SEEDS, refOf } from '@/content/demo'
import { showRef } from '@/lib/refs'

/**
 * Three things every test gets without asking.
 *
 * 1. It fails if the browser logs an error or the server answers with a 5xx, whatever else it was checking.
 * 2. It only ever looks at what is on screen. For a moment after moving between pages, Next.js still has the
 *    page you left in the document, hidden. A person cannot see or reach it, so the tests should not either.
 * 3. It comes from its own made-up address, so the brakes on guessing in one test never trip another.
 */
export const test = base.extend<{ problems: string[] }>({
  page: async ({ page }, provide) => {
    const octet = () => crypto.randomInt(1, 255)
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${octet()}.${octet()}.${octet()}` })
    const locator = page.locator.bind(page)
    const getByLabel = page.getByLabel.bind(page)
    const getByText = page.getByText.bind(page)
    page.locator = (...args: Parameters<Page['locator']>) => locator(...args).filter({ visible: true })
    page.getByLabel = (...args: Parameters<Page['getByLabel']>) => getByLabel(...args).filter({ visible: true })
    page.getByText = (...args: Parameters<Page['getByText']>) => getByText(...args).filter({ visible: true })
    await provide(page)
  },
  problems: [
    async ({ page }, provide) => {
      const problems: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console: ${message.text()} ${message.location().url}`.trim())
      })
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`))
      page.on('response', (response) => {
        if (response.status() >= 500) problems.push(`${response.status()} from ${response.url()}`)
      })
      await provide(problems)
      expect(problems, 'the browser console and the server should be free of errors').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

export interface Person {
  name: string
  ref: string
  /** The reference as it is printed on a letter. */
  shown: string
  id: string
  day: string
  month: string
  year: string
  seed: (typeof SEEDS)[number]
}

function person(stem: string): Person {
  const i = SEEDS.findIndex((s) => s.stem === stem)
  const seed = SEEDS[i]
  const [y, m, d] = seed.dob.split('-').map(Number)
  const ref = refOf(stem)
  return { name: seed.name, ref, shown: showRef(ref), id: `SM${104_211 + i * 37}`, day: String(d), month: String(m), year: String(y), seed }
}

/** The made-up people, by the state they start in. */
export const WHO = {
  waiting: person('K7MR4QX'), // Margaret: on the waiting list, asked if she still needs an assessment
  booked: person('HB2T9WN'), // James: assessment booked at home
  received: person('PX4D7GK'), // Fatima: just received
  allocated: person('W3NC8RJ'), // Robert: with a worker
  assessed: person('TQ6V2MY'), // Elaine: assessment done
  closed: person('CZ9F3HS'), // Thomas: closed, no longer needed
  noTexts: person('R8JK5DW'), // Agnes: on the waiting list, letters only
  answered: person('E5YB4NQ'), // David: answered "not sure", told the team about a change
}

export const ALL = Object.values(WHO)

/** Enters a person's reference and date of birth on the details page. */
export async function enterDetails(page: Page, p: Pick<Person, 'shown' | 'day' | 'month' | 'year'>) {
  await page.goto('/check')
  await page.getByLabel('Reference number').fill(p.shown)
  await page.getByLabel('Day').fill(p.day)
  await page.getByLabel('Month').fill(p.month)
  await page.getByLabel('Year').fill(p.year)
  await page.getByRole('button', { name: 'Continue' }).click()
}

/** Enters the details and waits for the request page. */
export async function signIn(page: Page, p: Person) {
  await enterDetails(page, p)
  await expect(page).toHaveURL(/\/status$/)
  await expect(page.locator('.govuk-caption-l')).toHaveText(`Reference ${p.shown}`)
}

/** Puts the demo case system and Queueless back to the made-up people as they started. */
export async function resetDemo(page: Page) {
  await page.goto('/case-system')
  await page.getByText('Put the demo back to how it started').click()
  await page.getByRole('button', { name: 'Reset the demo' }).click()
  await expect(success(page)).toContainText('The demo is back to how it started.')
}

/** The green banner that confirms something worked. */
export const success = (page: Page): Locator => page.locator('.govuk-notification-banner--success')

export const errorSummary = (page: Page): Locator => page.locator('.govuk-error-summary')

/** A test that visits a missing page on purpose expects the browser to log the 404. This takes that one line out. */
export function expect404(problems: string[], path: string) {
  const i = problems.findIndex((p) => p.includes('404 (Not Found)') && p.includes(path))
  if (i >= 0) problems.splice(i, 1)
}
