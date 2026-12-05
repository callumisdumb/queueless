import { type Locator, type Page, test as base, expect } from '@playwright/test'

/**
 * Two things every test gets without asking.
 *
 * 1. It fails if the browser logs an error or the server answers with a 5xx, whatever else it was checking.
 *    A test that expects one empties the list itself.
 * 2. It only ever looks at what is on screen. For a moment after moving between pages, Next.js still has the
 *    page you left in the document, hidden. A person cannot see or reach it, so the tests should not either.
 */
export const test = base.extend<{ problems: string[] }>({
  page: async ({ page }, provide) => {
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

/** The line that confirms what just happened. */
export const notice = (page: Page): Locator => page.locator('.notice')

/** Puts the made-up people, the rules and the case system back to the start. */
export async function resetDemo(page: Page) {
  await page.goto('/staff')
  await page.getByText('About this demo').click()
  await page.getByRole('button', { name: 'Reset the demo data' }).click()
  await expect(notice(page)).toHaveText('The demo data is back to the start.')
}

/** Opens one person's record on the staff side and returns the panel it is shown in. */
export async function openRecord(page: Page, ref: string): Promise<Locator> {
  await page.goto(`/staff?case=${ref}`)
  const record = page.locator('#record')
  await expect(record.getByRole('heading', { level: 2 })).toBeVisible()
  return record
}

export const row = (page: Page, ref: string): Locator => page.locator(`.qrow[data-ref="${ref}"]`)

/**
 * The name of the hidden field that tells the server which action a form is for.
 * The tests need it to send a form the way another program would, without the browser.
 */
export async function actionField(form: Locator): Promise<string> {
  const name = await form.locator('input[name^="$ACTION_ID_"]').first().getAttribute('name')
  if (!name) throw new Error('This form has no action field.')
  return name
}

/** The six made-up people the tests lean on, by what state they start in. */
export const WHO = {
  onTheList: 'QL-7H3K', // Moira: checked, with a check-in waiting for an answer
  assigned: 'QL-8R2W', // Farid: has an assessor, due a check-in, can come at short notice
  booked: 'QL-7F2A', // Douglas: visit booked
  bookedCritical: 'QL-2M9T', // Tam: visit booked, outcome is the next step
  changed: 'QL-5X4D', // Agnes: a relative reported a change
  mayStop: 'QL-9P4G', // Wullie: said he may not need it
  silent: 'QL-2K7Y', // Jean: no reply to a check-in
  notFunded: 'QL-5H9E', // Effie: assessed, not funded, closed
  started: 'QL-8D3F', // Senga: support started
} as const
