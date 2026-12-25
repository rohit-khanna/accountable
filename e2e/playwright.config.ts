import { execFileSync } from 'node:child_process'
import { defineConfig } from '@playwright/test'
import { SIGNED_IN } from './helpers'

const PORT_SETTINGS = ['E2E_WEB_PORT', 'E2E_API_PORT', 'E2E_AUTH_PORT']
// Asks the OS for free ports, holding them all at once so that they differ from each other.
const FIND_FREE_PORTS = `
const net = require('node:net')
const servers = Array.from({ length: ${PORT_SETTINGS.length} }, () => net.createServer().listen(0, '127.0.0.1'))
Promise.all(servers.map((s) => new Promise((ready) => s.on('listening', ready)))).then(() => {
  console.log(servers.map((s) => s.address().port).join(' '))
  for (const s of servers) s.close()
})`

/**
 * Each run uses free ports, so that test runs in several worktrees don't use each other's app. The workers and the
 * test app inherit them, and the workers load this file again, so the ports are chosen only once.
 */
if (!process.env.E2E_WEB_PORT) {
  const ports = execFileSync(process.execPath, ['-e', FIND_FREE_PORTS], { encoding: 'utf-8' }).trim().split(' ')
  PORT_SETTINGS.forEach((name, i) => {
    process.env[name] = ports[i]
  })
}
const WEB_PORT = process.env.E2E_WEB_PORT
const STARTUP_TIMEOUT_MS = 60_000
const SMALL_SCREENS = 'mobile.spec.ts'
const LAYOUT = 'layout.spec.ts'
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
  // Sign in once, and start every other test signed in. The layout tests measure panels whose height depends on the
  // data, so they run next, on the sample data, before any other test changes it.
  projects: [
    { name: 'sign in', testMatch: 'auth.setup.ts' },
    { name: 'layout', testMatch: LAYOUT, use: { storageState: SIGNED_IN }, dependencies: ['sign in'] },
    {
      name: 'tests',
      testIgnore: [SMALL_SCREENS, LAYOUT],
      use: { storageState: SIGNED_IN },
      dependencies: ['layout'],
    },
    { name: 'phone', testMatch: SMALL_SCREENS, use: small(375, 667), dependencies: ['layout'] },
    { name: 'tablet', testMatch: SMALL_SCREENS, use: small(768, 1024), dependencies: ['layout'] },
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
