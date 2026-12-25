import { act, screen, within } from '@testing-library/react'
import { cloneElement, type ReactElement } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { ADDED_BY, fakeApi, makeDashboard, makeEntry, refuse, renderApp } from '../../test-utils'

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
  expect(screen.getByTestId('revenue-total')).toHaveTextContent('$78,000')
  expect(screen.getByTestId('lost-value-total')).toHaveTextContent('$3,000')
  const revenue = screen.getByTestId('revenue-chart')
  expect(revenue).toHaveAttribute('aria-label', expect.stringContaining('Best month December, $12,000 won.'))
  expect(revenue.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(24)
  expect(revenue).toHaveTextContent('so far')
  expect(screen.getByTestId('won-total')).toHaveTextContent('12')
  expect(screen.getByTestId('lost-total')).toHaveTextContent('6')
})

test('the funnel shows open deals by stage, with won and lost below', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  const funnel = await screen.findByTestId('funnel')
  expect(screen.getByText('Open deals by stage')).toBeInTheDocument()
  const rows = funnel.querySelectorAll('.lf-row')
  expect([...rows].map((r) => r.textContent)).toEqual([
    'New1 deal$100,000',
    'Qualified8 deals$80,000',
    'Proposal5 deals$0',
    'Negotiation0 deals$0',
  ])
  const bars = funnel.querySelectorAll<HTMLElement>('.lf-bar')
  expect([...bars].map((b) => b.style.width)).toEqual(['100%', '80%'])
  expect(funnel).not.toHaveTextContent('moved on')
  expect(screen.getByText('Won, 12 months')).toBeInTheDocument()
  expect(screen.getByText('Lost, 12 months')).toBeInTheDocument()
  expect(screen.getByTestId('funnel-won')).toHaveTextContent('$78,000')
  expect(screen.getByTestId('funnel-lost')).toHaveTextContent('$3,000')
})

test('an empty funnel draws no bars and shows $0', async () => {
  const empty = (['new', 'qualified', 'proposal', 'negotiation'] as const).map((stage) => ({
    stage,
    count: 0,
    value: 0,
  }))
  fakeApi({ 'GET /dashboard': makeDashboard({ funnel: empty, revenue_total: 0, lost_value_total: 0 }) })
  renderApp('/')
  const funnel = await screen.findByTestId('funnel')
  expect(funnel.querySelectorAll('.lf-row')).toHaveLength(4)
  expect(funnel.querySelectorAll('.lf-bar')).toHaveLength(0)
  expect(funnel).toHaveTextContent('0 deals')
  expect(screen.getByTestId('funnel-won')).toHaveTextContent('$0')
  expect(screen.getByTestId('funnel-lost')).toHaveTextContent('$0')
})

test('the headline compares this month with the whole of last month', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard({ won_this_month: { revenue: 4950, count: 2 } }) })
  renderApp('/')
  const headline = await screen.findByRole('region', { name: 'Revenue won in December so far' })
  expect(within(headline).getByTestId('kpi-won-revenue')).toHaveTextContent('$4,950')
  expect(headline).toHaveTextContent("45% of November's total, $11,000")
  expect(screen.getByTestId('headline-bar').firstElementChild).toHaveStyle({ width: '45%' })
})

test('the headline has no bar or share when nothing was won last month', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard({ won_last_month: { revenue: 0, count: 0 } }) })
  renderApp('/')
  const headline = await screen.findByRole('region', { name: 'Revenue won in December so far' })
  expect(headline).toHaveTextContent('Nothing was won in November')
  expect(headline).not.toHaveTextContent('%')
  expect(screen.queryByTestId('headline-bar')).not.toBeInTheDocument()
})

test('the headline shows the real share with a full bar when ahead of last month', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard({ won_this_month: { revenue: 13200, count: 2 } }) })
  renderApp('/')
  expect(await screen.findByText(/120% of November's total/)).toBeInTheDocument()
  expect(screen.getByTestId('headline-bar').firstElementChild).toHaveStyle({ width: '100%' })
})

test('the strip has the other three figures, not the revenue', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  const strip = await screen.findByRole('region', { name: 'Key figures' })
  const ids = [...strip.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid'))
  expect(ids).toEqual(['kpi-won-count', 'kpi-open', 'kpi-expected'])
})

test('the summary names the best month and its revenue', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard({ best_month: '2026-06' }) })
  renderApp('/')
  const revenue = await screen.findByTestId('revenue-chart')
  expect(revenue).toHaveAttribute('aria-label', expect.stringContaining('Best month June, $6,000 won.'))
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

test("the Money section holds the money area's panels", async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  const section = await screen.findByRole('region', { name: 'Money' })
  expect(within(section).getByRole('heading', { name: 'What customers owe' })).toBeInTheDocument()
  expect(within(section).getByRole('heading', { name: 'Payments received' })).toBeInTheDocument()
})

test('the panels come in rows: the charts, then follow-ups and recent activity, then Money', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  await screen.findByRole('heading', { name: 'Payments received' })
  // The key figures have no heading, so their strip is found by its label and stands in the list as "Key figures".
  const keyFigures = screen.getByRole('region', { name: 'Key figures' })
  const headings = [...document.querySelectorAll('h2, [aria-label="Key figures"]')].map((el) =>
    el === keyFigures ? 'Key figures' : (el.textContent ?? ''),
  )
  const order = [
    /^Revenue won in/,
    /^Key figures$/,
    /^Won and lost by month$/,
    /^Deals won and lost$/,
    /^Sales funnel$/,
    /^Follow-ups$/,
    /^Recent activity$/,
    /^Money$/,
    /^What customers owe$/,
  ].map((name) => headings.findIndex((h) => name.test(h)))
  expect(order).not.toContain(-1)
  expect(order).toEqual([...order].sort((a, b) => a - b))
})

test("this month's revenue and the key figures share the first row, revenue first", async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  const headline = await screen.findByRole('region', { name: 'Revenue won in December so far' })
  const row = headline.parentElement
  expect(row).toHaveClass('hero')
  expect([...(row?.children ?? [])]).toEqual([headline, screen.getByRole('region', { name: 'Key figures' })])
})

/** Stands in for IntersectionObserver, which jsdom lacks, and lets a test say whether the Money heading is on screen. */
function stubObserver() {
  let report: (onScreen: boolean) => void = () => {}
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        report = (onScreen) =>
          callback(
            [
              {
                isIntersecting: onScreen,
                boundingClientRect: { top: onScreen ? 0 : 900 },
              } as IntersectionObserverEntry,
            ],
            this as unknown as IntersectionObserver,
          )
      }
      observe() {}
      disconnect() {}
    },
  )
  return (onScreen: boolean) => act(() => report(onScreen))
}

test('while the Money section is below the screen, a chip takes you there', async () => {
  const report = stubObserver()
  const scrolled = vi.fn()
  Element.prototype.scrollIntoView = scrolled
  fakeApi({ 'GET /dashboard': makeDashboard() })
  const { user } = renderApp('/')
  const heading = await screen.findByRole('heading', { name: 'Money', level: 2 })
  report(false)
  await user.click(screen.getByRole('button', { name: 'Money below' }))
  expect(scrolled).toHaveBeenCalled()
  expect(heading).toHaveFocus()
  report(true)
  expect(screen.queryByRole('button', { name: 'Money below' })).not.toBeInTheDocument()
})
