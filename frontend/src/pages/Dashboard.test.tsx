import { screen, within } from '@testing-library/react'
import { cloneElement, type ReactElement } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { ADDED_BY, fakeApi, makeDashboard, makeEntry, refuse, renderApp } from '../test-utils'

// jsdom has no layout, so give the charts a fixed size instead of measuring their box.
vi.mock('recharts', async (importOriginal) => {
  const recharts = await importOriginal<typeof import('recharts')>()
  return {
    ...recharts,
    ResponsiveContainer: ({ children, height }: { children: ReactElement; height: number }) =>
      cloneElement(children as ReactElement<{ width: number; height: number }>, { width: 800, height }),
  }
})

afterEach(() => vi.unstubAllGlobals())

const overdue = makeEntry({ id: 1, description: 'Send the quote', follow_up_date: '2026-12-01' })
const upcoming = makeEntry({
  id: 2,
  description: 'Book a demo',
  follow_up_date: '2026-12-15',
  contact_id: null,
  contact_name: null,
  deal_id: 10,
  deal_name: 'Acme renewal',
})

test('shows the key figures, charts and funnel', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  expect(screen.getByText('Loading the dashboard...')).toBeInTheDocument()
  expect(await screen.findByTestId('kpi-open')).toHaveTextContent('$50,000')
  expect(screen.getByText('4 open deals')).toBeInTheDocument()
  expect(screen.getByTestId('kpi-won-count')).toHaveTextContent('2')
  expect(screen.getByText('November: $11,000')).toBeInTheDocument()
  const revenue = screen.getByTestId('revenue-chart')
  expect(revenue).toHaveAttribute('aria-label', expect.stringContaining('Best month December, $12,000.'))
  expect(revenue.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(12)
  expect(revenue).toHaveTextContent('so far')
  expect(screen.getByTestId('won-total')).toHaveTextContent('12')
  expect(screen.getByTestId('lost-total')).toHaveTextContent('6')
  const funnel = screen.getByTestId('funnel')
  expect(funnel).toHaveTextContent('80% of value moved on')
  expect(funnel).toHaveTextContent('No value yet')
})

test('the summary names the best month and its revenue', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard({ best_month: '2026-06' }) })
  renderApp('/')
  const revenue = await screen.findByTestId('revenue-chart')
  expect(revenue).toHaveAttribute('aria-label', expect.stringContaining('Best month June, $6,000.'))
})

test('with nothing to do, the lists say so', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard({ best_month: null, funnel: [] }) })
  renderApp('/')
  expect(await screen.findByText('Nothing overdue.')).toBeInTheDocument()
  expect(screen.getByText('Nothing due in the next 10 days.')).toBeInTheDocument()
  expect(screen.getByText('Nothing has happened yet.')).toBeInTheDocument()
  expect(screen.getByTestId('revenue-chart')).not.toHaveAttribute('aria-label', expect.stringContaining('Best'))
})

test('lists follow-ups and recent activity with their sources', async () => {
  fakeApi({
    'GET /dashboard': makeDashboard({ overdue: [overdue], upcoming: [upcoming], recent: [overdue, upcoming] }),
  })
  renderApp('/')
  const overdueList = await screen.findByTestId('overdue')
  expect(overdueList).toHaveTextContent('Send the quote')
  expect(overdueList).toHaveTextContent('Overdue')
  expect(within(screen.getByTestId('upcoming')).getByRole('link', { name: 'Acme renewal' })).toBeInTheDocument()
  const recent = screen.getByRole('list', { name: 'Recent activity' })
  expect(recent.children).toHaveLength(2)
  for (const entry of recent.children) expect(entry).toHaveTextContent(`Added by ${ADDED_BY}`)
})

test('ticking a follow-up marks it done, and unticks it if that fails', async () => {
  let fail = false
  const api = fakeApi({
    'GET /dashboard': makeDashboard({ overdue: [overdue] }),
    'POST /activities/1/done': () => (fail ? refuse('Could not save.') : overdue),
  })
  const { user } = renderApp('/')
  const box = await screen.findByRole('checkbox', { name: 'Mark done: Send the quote' })
  await user.click(box)
  expect(api.sent('POST', '/activities/1/done')[0].body).toEqual({ done: true })
  fail = true
  await user.click(box)
  await user.click(box)
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save.')
  expect(box).not.toBeChecked()
})
