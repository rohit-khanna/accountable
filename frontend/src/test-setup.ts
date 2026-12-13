import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // jsdom keeps these within a test file, so a mode set by one test must not leak into the next.
  localStorage.clear()
  delete document.documentElement.dataset.theme
})
