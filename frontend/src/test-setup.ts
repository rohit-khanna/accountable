import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { startSession } from './lib/session'
import { setTestSession, TEST_EMAIL } from './test-session'

vi.mock('./lib/supabase', () => import('./test-session'))

// jsdom has no matchMedia. This device prefers light mode; a test can replace it.
window.matchMedia = (query) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList

beforeAll(startSession)
// Tests start signed in.
beforeEach(() => setTestSession(TEST_EMAIL))

afterEach(() => {
  cleanup()
  // jsdom keeps these within a test file, so a mode set by one test must not leak into the next.
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
