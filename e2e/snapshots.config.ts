import { defineConfig } from '@playwright/test'
import base from './playwright.config'

/**
 * Takes full-page pictures of every page in dark mode, for the README. Run it with `npm run snapshots`.
 * It uses the same test app as the end-to-end tests, with fresh sample data.
 */
export default defineConfig({
  ...base,
  // Only this file. Its name doesn't end in .spec.ts, so the end-to-end tests never run it.
  testMatch: 'snapshots.ts',
  timeout: 120_000,
  use: { ...base.use, colorScheme: 'dark' },
  projects: [{ name: 'snapshots' }],
})
