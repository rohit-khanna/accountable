import { screen, within } from '@testing-library/react'
import { cloneElement, type ReactElement } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDashboard, renderApp } from '../../../test-utils'
import { makeFigures } from '../test-data'

// jsdom has no layout, so give the chart a fixed size instead of measuring its box.
vi.mock('recharts', async (importOriginal) => {
  const recharts = await importOriginal<typeof import('recharts')>()
  return {
    ...recharts,
    ResponsiveContainer: ({ children, height }: { children: ReactElement; height: number }) =>
      cloneElement(children as ReactElement<{ width: number; height: number }>, { width: 800, height }),
  }
})

afterEach(() => vi.unstubAllGlobals())

async function money() {
  return within(await screen.findByRole('region', { name: 'Money' }))
}

test('the Money section shows what is owed and how much is overdue', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard(), 'GET /bills/dashboard': makeFigures() })
  renderApp('/')
  const section = await money()
  expect(await section.findByTestId('bills-unpaid')).toHaveTextContent('$12,015.00')
  expect(section.getByText('8 unpaid bills')).toBeInTheDocument()
  expect(section.getByTestId('bills-overdue')).toHaveTextContent('$1,262.50 overdue, 3 bills')
})

test('the timeline shows the bills due in the next 30 days, and Bills to pay lists the overdue ones', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard(), 'GET /bills/dashboard': makeFigures() })
  renderApp('/')
  const section = await money()
  const timeline = await section.findByRole('img', { name: /Bills due in the next 30 days/ })
  expect(timeline).toHaveTextContent('Elm Street Offices$3,150.00')
  expect(timeline).toHaveTextContent('Bold Ink Marketing$4,200.00')
  expect(section.getByText('$7,350.00, 2 bills')).toBeInTheDocument()
  const overdue = section.getByRole('list', { name: 'Overdue bills' })
  expect(overdue).toHaveTextContent('Kestrel Contracting9 days late$950.00')
  expect(overdue.closest('section')).toBe(section.getByRole('heading', { name: 'Bills to pay' }).closest('section'))
  const due = section.getByRole('list', { name: 'Bills due' })
  expect([...due.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
    'Elm Street OfficesDue Dec 26, 2026 EST$3,150.00',
    'Bold Ink MarketingDue Jan 12, 2027 EST$4,200.00',
  ])
  expect(within(due).getByRole('link', { name: 'Elm Street Offices' })).toHaveAttribute('href', '/bills/1')
})

test('with nothing due, the timeline says so', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard(), 'GET /bills/dashboard': makeFigures({ due_soon: [] }) })
  renderApp('/')
  expect(await (await money()).findByText('Nothing due in the next 30 days.')).toBeInTheDocument()
})

test('the spending chart says it counts bills by the month they were paid, with each category in its legend', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard(), 'GET /bills/dashboard': makeFigures() })
  renderApp('/')
  const section = await money()
  expect(await section.findByText('Paid bills, by the month they were paid')).toBeInTheDocument()
  const keys = section.getByRole('list', { name: 'Spending by category, last 12 months' })
  expect(keys).toHaveTextContent('Software $28,800.00')
  expect(keys).toHaveTextContent('Travel $6,600.00')
  expect(section.getByTestId('spending-chart').querySelectorAll('.recharts-bar').length).toBe(6)
})
