import { act, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { setTestSession, TEST_EMAIL } from '../test-session'
import { fakeApi, renderApp, setWidth } from '../test-utils'

beforeEach(() => {
  // Already December 20 in UTC, and still December 19 in US Eastern.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-20T02:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('the top bar holds the links, the search box, the date and the initials button', async () => {
  fakeApi({})
  renderApp('/nowhere')
  const bar = within(screen.getByRole('banner'))
  const links = within(bar.getByRole('navigation', { name: 'Main' })).getAllByRole('link')
  expect(links.map((l) => l.textContent)).toEqual([
    'Dashboard',
    'Organizations',
    'Contacts',
    'Deals',
    'Pipeline',
    'Products',
  ])
  expect(
    bar.getByRole('combobox', { name: 'Search organizations, contacts, deals, products, quotes and invoices' }),
  ).toBeInTheDocument()
  expect(bar.getByRole('button', { name: `Menu for ${TEST_EMAIL}` })).toBeInTheDocument()
  expect(await bar.findByText('December 19, 2026')).toHaveAttribute('datetime', '2026-12-19')
})

test('the link of the current page is marked, and the date is right after midnight', async () => {
  fakeApi({ 'GET /deals': [] })
  const { user } = renderApp('/nowhere')
  await screen.findByText('December 19, 2026')
  vi.setSystemTime(new Date('2026-12-20T12:00:00Z'))
  await user.click(screen.getByRole('link', { name: 'Deals' }))
  expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: 'Contacts' })).not.toHaveAttribute('aria-current')
  expect(screen.getByText('December 20, 2026')).toBeInTheDocument()
})

test('on a phone, every link keeps its name, and a button opens and closes the search box', async () => {
  setWidth(375)
  fakeApi({})
  const { user } = renderApp('/nowhere')
  for (const name of ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline', 'Products']) {
    expect(screen.getByRole('link', { name })).toBeInTheDocument()
  }
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  const opener = screen.getByRole('button', { name: 'Search' })
  await user.click(opener)
  expect(screen.getByRole('combobox')).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  expect(opener).toHaveFocus()

  await user.click(opener)
  await user.click(screen.getByRole('button', { name: 'Close search' }))
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  expect(opener).toHaveFocus()
})

test('the Money menu lists the money pages', async () => {
  fakeApi({})
  const { user } = renderApp('/nowhere')
  await user.click(screen.getByRole('button', { name: 'Money' }))
  expect(await screen.findByRole('menuitem', { name: 'Quotes' })).toHaveAttribute('href', '/quotes')
  expect(await screen.findByRole('menuitem', { name: 'Invoices' })).toHaveAttribute('href', '/invoices')
})

test('the top bar says "Read-only" for a read-only person only', () => {
  fakeApi({})
  renderApp('/nowhere')
  expect(within(screen.getByRole('banner')).queryByText('Read-only')).not.toBeInTheDocument()
  act(() => setTestSession('viewer@acme.com', { role: 'readonly' }))
  expect(within(screen.getByRole('banner')).getByText('Read-only')).toBeInTheDocument()
})
