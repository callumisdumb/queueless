import { defineConfig, devices } from '@playwright/test'
import { LOCKED_URL, OPEN_URL, TEST_PASSCODE } from './e2e/settings'

/**
 * Browser tests. They run against the production build (`npm run build` first), three ways:
 * with JavaScript, with JavaScript switched off, and against a copy with the staff pages locked.
 * The journeys run both with and without JavaScript, which is how the "works without JavaScript" claim is proved.
 *
 * Set CHROME_PATH to use a Chrome that is already installed instead of the one Playwright downloads.
 */
const chrome = process.env.CHROME_PATH
const port = (url: string) => new URL(url).port

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    ...devices['Desktop Chrome'],
    launchOptions: chrome ? { executablePath: chrome } : {},
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'with-javascript',
      testMatch: /(journeys|wording|enhancements|accessibility|security)\.spec\.ts$/,
      use: { baseURL: OPEN_URL },
    },
    {
      name: 'without-javascript',
      testMatch: /(journeys|wording|no-javascript)\.spec\.ts$/,
      use: { baseURL: OPEN_URL, javaScriptEnabled: false },
    },
    {
      name: 'locked',
      testMatch: /locked\.spec\.ts$/,
      use: { baseURL: LOCKED_URL },
    },
  ],
  webServer: [
    {
      command: 'node e2e/serve.mjs',
      url: OPEN_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PORT: port(OPEN_URL), QUEUELESS_DB: '.tmp/e2e-open.db', QUEUELESS_DEMO: 'on', STAFF_PASSCODE: '', SESSION_SECRET: '' },
    },
    {
      command: 'node e2e/serve.mjs',
      url: LOCKED_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PORT: port(LOCKED_URL), QUEUELESS_DB: '.tmp/e2e-locked.db', QUEUELESS_DEMO: 'on', STAFF_PASSCODE: TEST_PASSCODE, SESSION_SECRET: '' },
    },
  ],
})
