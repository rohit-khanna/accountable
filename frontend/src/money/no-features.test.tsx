import { screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDashboard, renderApp } from '../test-utils'

// As if no money feature were built yet: quotes and invoices are still empty, and bills is made empty here.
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
