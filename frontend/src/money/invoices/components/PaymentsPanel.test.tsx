import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDashboard, renderApp } from '../../../test-utils'
import { makeInvoiceDashboard } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

test('shows the 12-month total and describes the chart', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard(), 'GET /invoices/dashboard': makeInvoiceDashboard() })
  renderApp('/')
  const panel = await screen.findByRole('region', { name: 'Payments received' })
  // 1 + 2 + ... + 12 thousand dollars.
  expect(await within(panel).findByTestId('payments-total')).toHaveTextContent('$78,000.00')
  expect(within(panel).getByTestId('payments-chart')).toHaveAccessibleName(
    'Payments received by month over the last 12 months, $78,000.00 in all. Best month December, $12,000.00. December so far $12,000.00.',
  )
})
