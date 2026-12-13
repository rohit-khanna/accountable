/// <reference types="vitest/config" />

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiPort = process.env.API_PORT ?? '8000'
// Unit tests must cover at least this percentage of the code.
const MIN_COVERAGE = 80

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.WEB_PORT ?? 5173),
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    env: { TZ: 'America/New_York' },
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      exclude: ['src/test-utils.tsx', 'src/test-setup.ts'],
      thresholds: { lines: MIN_COVERAGE, functions: MIN_COVERAGE, branches: MIN_COVERAGE, statements: MIN_COVERAGE },
    },
  },
})
