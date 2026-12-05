/**
 * Automated accessibility checks on every screen, in light and dark, plus reflow and keyboard checks.
 * Automated checks find only some problems. They do not replace testing with people who use assistive technology.
 */
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { WHO, expect, notice, resetDemo, test } from './fixtures'

const SCREENS: [name: string, path: string][] = [
  ['the finder', '/'],
  ['the finder with an error', '/?ref=QL-0000'],
  ['a tracker with a check-in', `/t/${WHO.onTheList}`],
  ['a tracker with a booked visit', `/t/${WHO.booked}`],
  ['a tracker after a decision not to fund', `/t/${WHO.notFunded}`],
  ['a tracker once support has started', `/t/${WHO.started}`],
  ['a tracker for a reference nobody has', '/t/QL-0000'],
  ['the change form', `/t/${WHO.onTheList}/change`],
  ['the change form with an error', `/t/${WHO.onTheList}/change?err=empty`],
  ['the stop page', `/t/${WHO.onTheList}/stop`],
  ['the get-ready form', `/t/${WHO.onTheList}/ready`],
  ['the get-ready form with an error', `/t/${WHO.onTheList}/ready?err=empty`],
  ['the staff queue', '/staff'],
  ['the staff queue with the list tools open', '/staff?tools=1'],
  ['a record with a reported change', `/staff?case=${WHO.changed}`],
  ['a record at the outcome step', `/staff?case=${WHO.bookedCritical}`],
  ['a record with a priority error', `/staff?case=${WHO.assigned}&err=why&band=substantial`],
  ['a record with a request to stop', `/staff?case=${WHO.mayStop}`],
  ['a closed record', `/staff?case=${WHO.notFunded}`],
  ['the link page', '/link'],
  ['the wording page', '/wording'],
  ['the wording page for text messages', '/wording?g=texts'],
  ['the wording page with a refused change', '/wording?g=ticket&edit=ticket.hello&draft=Hello%20there.'],
  ['the standards page', '/standards'],
]

/** Opens every fold on the page so the checks see what is inside. */
async function openEverything(page: Page) {
  await page.evaluate(() => {
    for (const fold of document.querySelectorAll('details')) fold.open = true
  })
}

async function violations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes[0]?.target.join(' ')}`)
}

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage()
  await resetDemo(page)
  await page.close()
})

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`in ${scheme} mode`, () => {
    test.use({ colorScheme: scheme })
    for (const [name, path] of SCREENS) {
      test(`${name} passes the automated accessibility checks`, async ({ page }) => {
        await page.goto(path)
        await openEverything(page)
        expect(await violations(page)).toEqual([])
      })
    }
  })
}

test.describe('on a small screen', () => {
  test.use({ viewport: { width: 320, height: 640 } })
  for (const [name, path] of SCREENS) {
    test(`${name} fits a 320 pixel screen without scrolling sideways`, async ({ page }) => {
      await page.goto(path)
      await openEverything(page)
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(width).toBeLessThanOrEqual(320)
    })
  }
})

/** Presses Tab until the given control has the focus, the way a keyboard user would reach it. */
async function tabTo(page: Page, control: ReturnType<Page['locator']>) {
  for (let presses = 0; presses < 80; presses++) {
    await page.keyboard.press('Tab')
    if (await control.evaluate((el) => el === document.activeElement)) return
  }
  throw new Error('The control was never reached with the Tab key.')
}

test.describe('with a keyboard alone', () => {
  test('the first stop is a link that skips to the main content', async ({ page }) => {
    await page.goto('/staff')
    await page.keyboard.press('Tab')
    const skip = page.locator(':focus')
    await expect(skip).toHaveText('Skip to the main content')
    await expect(skip).toBeInViewport()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/#main$/)
  })

  test('a person can find their request and answer a check-in', async ({ page }) => {
    await resetDemo(page)
    await page.goto('/')
    await tabTo(page, page.getByLabel('Reference'))
    await page.keyboard.type('ql-7h3k')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/t\/QL-7H3K$/)

    await tabTo(page, page.getByRole('button', { name: 'Yes, I still need it' }))
    await page.keyboard.press('Enter')
    await expect(notice(page)).toHaveText('Thanks. You stay on the list.')
  })

  test('every kind of control shows where the focus is', async ({ page }) => {
    await page.goto(`/t/${WHO.booked}`)
    const controls = [page.getByRole('link', { name: 'Change my answers' }), page.getByRole('link', { name: "I can't make this time" }), page.getByText('Help while you wait')]
    for (const control of controls) {
      await tabTo(page, control)
      const ring = await control.evaluate((el) => {
        const style = getComputedStyle(el)
        return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) }
      })
      expect(ring.style, 'a visible focus ring').not.toBe('none')
      expect(ring.width).toBeGreaterThanOrEqual(2)
    }
  })
})
