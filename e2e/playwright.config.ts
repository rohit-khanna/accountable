import { defineConfig } from '@playwright/test'

const API_PORT = 8010
const WEB_PORT = 5183
const env = { ACCOUNTABLE_DB: 'data/test.db' }

export default defineConfig({
  testDir: '.',
  globalSetup: './global-setup.ts',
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
  webServer: [
    {
      command: `uv run uvicorn backend.app.main:app --port ${API_PORT}`,
      cwd: '..',
      env,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -w frontend -- --bypass-lock --host 127.0.0.1',
      cwd: '..',
      env: { API_PORT: String(API_PORT), WEB_PORT: String(WEB_PORT) },
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
    },
  ],
})
