import { defineConfig } from '@playwright/test'
import { SIGNED_IN } from './helpers'

const WEB_PORT = 5183
const STARTUP_TIMEOUT_MS = 60_000
const SMALL_SCREENS = 'mobile.spec.ts'
const small = (width: number, height: number) => ({
  storageState: SIGNED_IN,
  viewport: { width, height },
  hasTouch: true,
  isMobile: true,
})

export default defineConfig({
  testDir: '.',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  // On CI, also write an HTML report, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [['list'], ['html', { outputFolder: '../playwright-report', open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: process.env.E2E_CHANNEL ?? 'chrome',
    viewport: { width: 1440, height: 900 },
    timezoneId: 'America/New_York',
    trace: 'retain-on-failure',
  },
  // Sign in once, and start every other test signed in.
  projects: [
    { name: 'sign in', testMatch: 'auth.setup.ts' },
    { name: 'tests', testIgnore: SMALL_SCREENS, use: { storageState: SIGNED_IN }, dependencies: ['sign in'] },
    { name: 'phone', testMatch: SMALL_SCREENS, use: small(375, 667), dependencies: ['sign in'] },
    { name: 'tablet', testMatch: SMALL_SCREENS, use: small(768, 1024), dependencies: ['sign in'] },
  ],
  webServer: {
    command: 'npm run dev:test',
    cwd: '..',
    // The frontend passes this on to the backend, so it answers once both are up.
    url: `http://127.0.0.1:${WEB_PORT}/health`,
    timeout: STARTUP_TIMEOUT_MS,
    reuseExistingServer: false,
  },
})
