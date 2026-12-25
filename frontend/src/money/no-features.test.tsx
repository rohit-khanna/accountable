import { screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDashboard, renderApp } from '../test-utils'

// As if no money feature were built yet: each feature is made empty here.
vi.mock('./quotes/feature', async () => ({ QUOTES: (await import('./feature')).EMPTY_FEATURE }))
vi.mock('./invoices/feature', async () => ({ INVOICES: (await import('./feature')).EMPTY_FEATURE }))
vi.mock('./bills/feature', async () => ({ BILLS: (await import('./feature')).EMPTY_FEATURE }))

afterEach(() => vi.unstubAllGlobals())

test('the Money menu is hidden while no money page is built', () => {
  fakeApi({})
  renderApp('/nowhere')
  expect(screen.queryByRole('button', { name: 'Money' })).not.toBeInTheDocument()
})

test('with no money panel built, the dashboard has no Money section', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  await screen.findByRole('heading', { name: 'Dashboard', level: 1 })
  expect(screen.queryByRole('region', { name: 'Money' })).not.toBeInTheDocument()
})

test('with no Money section, there is no cue to scroll down to it', async () => {
  // An observer that reports every element below the screen, so a cue would show if one were drawn.
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private callback: IntersectionObserverCallback) {}
      observe() {
        const entry = { isIntersecting: false, boundingClientRect: { top: 900 } } as IntersectionObserverEntry
        this.callback([entry], this as unknown as IntersectionObserver)
      }
      disconnect() {}
    },
  )
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  await screen.findByRole('heading', { name: 'Dashboard', level: 1 })
  expect(screen.queryByRole('button', { name: 'Money below' })).not.toBeInTheDocument()
})
