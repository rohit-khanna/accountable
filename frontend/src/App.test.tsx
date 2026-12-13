import { screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDashboard, renderApp } from './test-utils'

afterEach(() => vi.unstubAllGlobals())

test('the menu links to every section and marks the current one', async () => {
  fakeApi({ 'GET /organizations': [] })
  renderApp('/organizations')
  const nav = screen.getByRole('navigation', { name: 'Main' })
  expect(nav).toHaveTextContent('DashboardOrganizationsContactsDealsPipeline')
  expect(screen.getByRole('link', { name: 'Organizations' })).toHaveClass('on')
  expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveClass('on')
  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeInTheDocument()
})

test('an unknown address shows page not found', () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/nowhere')
  expect(screen.getByText('Page not found')).toBeInTheDocument()
})
