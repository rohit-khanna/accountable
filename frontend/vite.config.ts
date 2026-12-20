/// <reference types="vitest/config" />

import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const apiPort = process.env.API_PORT ?? '8000'
// Unit tests must cover at least this percentage of the code.
const MIN_COVERAGE = 80

const REPO_ROOT = resolve(import.meta.dirname, '..')
// The only settings the browser may see. DATABASE_URL holds a password, so it must never be listed here.
const BROWSER_SETTINGS = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']
const UNIT_TEST_SETTINGS: Record<string, string> = {
  SUPABASE_URL: 'http://supabase.test',
  SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
}

/** The Supabase settings, from the environment or else the repo's .env. Tests never read .env. */
function browserSettings(mode: string): Record<string, string> {
  if (mode === 'test') return UNIT_TEST_SETTINGS
  const inEnvironment = BROWSER_SETTINGS.every((name) => process.env[name])
  const values = inEnvironment ? process.env : loadEnv(mode, REPO_ROOT, BROWSER_SETTINGS)
  return Object.fromEntries(
    BROWSER_SETTINGS.map((name) => {
      const value = values[name]
      if (!value) throw new Error(`${name} is not set. Add it to .env, or to the environment.`)
      return [name, value]
    }),
  )
}

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: Object.fromEntries(
    Object.entries(browserSettings(mode)).map(([name, value]) => [`import.meta.env.${name}`, JSON.stringify(value)]),
  ),
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}`, '/health': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    env: { TZ: 'America/New_York' },
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/test-utils.tsx', 'src/test-setup.ts', 'src/test-session.ts'],
      thresholds: { lines: MIN_COVERAGE, functions: MIN_COVERAGE, branches: MIN_COVERAGE, statements: MIN_COVERAGE },
    },
  },
}))
