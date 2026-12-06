import { defineConfig, devices } from '@playwright/test'
import { LIVE_URL, LOCKED_URL, OPEN_URL, TEST_PASSCODE } from './e2e/settings'

/**
 * Browser tests. They run against the production build (`npm run build` first), four ways:
 * with JavaScript, with JavaScript switched off, against a copy with the staff pages locked,
 * and against a copy with demo mode off, set up for a private care provider with its own colour.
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
      testMatch: /(journeys|wording|accessibility|security)\.spec\.ts$/,
      use: { baseURL: OPEN_URL },
    },
    {
      name: 'without-javascript',
      testMatch: /(journeys|wording)\.spec\.ts$/,
      use: { baseURL: OPEN_URL, javaScriptEnabled: false },
    },
    {
      name: 'locked',
      testMatch: /locked\.spec\.ts$/,
      use: { baseURL: LOCKED_URL },
    },
    {
      name: 'live',
      testMatch: /live\.spec\.ts$/,
      use: { baseURL: LIVE_URL },
    },
  ],
  webServer: [
    {
      command: 'node e2e/serve.mjs',
      url: OPEN_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PORT: port(OPEN_URL), QUEUELESS_DB: '.tmp/e2e-open/queueless.db', QUEUELESS_DEMO: 'on', STAFF_PASSCODE: '', SESSION_SECRET: '' },
    },
    {
      command: 'node e2e/serve.mjs',
      url: LOCKED_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PORT: port(LOCKED_URL), QUEUELESS_DB: '.tmp/e2e-locked/queueless.db', QUEUELESS_DEMO: 'on', STAFF_PASSCODE: TEST_PASSCODE, SESSION_SECRET: '' },
    },
    {
      command: 'node e2e/serve.mjs',
      url: LIVE_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { PORT: port(LIVE_URL), QUEUELESS_DB: '.tmp/e2e-live/queueless.db', QUEUELESS_DEMO: 'off', QUEUELESS_SECTOR: 'private', QUEUELESS_BRAND_COLOUR: '#5b2a86', QUEUELESS_ALLOWED_ORIGINS: 'preview.example', STAFF_PASSCODE: TEST_PASSCODE, SESSION_SECRET: '' },
    },
  ],
})
