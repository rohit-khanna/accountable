import { act, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { setTestSession } from './test-session'
import { fakeApi, makeDashboard, makeDealDetail, renderApp } from './test-utils'

afterEach(() => vi.unstubAllGlobals())

test('the menu links to every section and marks the current one', async () => {
  fakeApi({ 'GET /organizations': [] })
  renderApp('/organizations')
  const nav = screen.getByRole('navigation', { name: 'Main' })
  expect(nav).toHaveTextContent('DashboardOrganizationsContactsDealsPipelineProducts')
  expect(screen.getByRole('link', { name: 'Organizations' })).toHaveClass('on')
  expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveClass('on')
  expect(await screen.findByRole('heading', { name: 'Organizations' })).toBeInTheDocument()
})

test('an unknown address shows page not found', () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/nowhere')
  expect(screen.getByText('Page not found')).toBeInTheDocument()
})

test.each(['/', '/organizations', '/deals/10', '/nowhere'])(
  'signed out, %s shows only the sign-in screen and asks the backend for nothing',
  (path) => {
    setTestSession(null)
    const { calls } = fakeApi({})
    renderApp(path)
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(calls).toEqual([])
  },
)

test('signing in opens the page at the address, and signing out brings the sign-in screen back', async () => {
  setTestSession(null)
  fakeApi({ 'GET /deals/10': makeDealDetail() })
  const { user } = renderApp('/deals/10')
  await user.type(screen.getByLabelText('Email'), 'jane@acme.com')
  await user.type(screen.getByLabelText('Password'), 'secret')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(await screen.findByRole('heading', { name: /Acme renewal/, level: 1 })).toBeInTheDocument()
  act(() => setTestSession(null))
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})
