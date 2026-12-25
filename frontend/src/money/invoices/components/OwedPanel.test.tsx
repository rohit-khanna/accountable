import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDashboard, renderApp } from '../../../test-utils'
import { makeInvoiceDashboard } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

test('shows what is owed, how much is overdue and each group', async () => {
  fakeApi({ 'GET /dashboard': makeDashboard(), 'GET /invoices/dashboard': makeInvoiceDashboard() })
  renderApp('/')
  const panel = await screen.findByRole('region', { name: 'What customers owe' })
  expect(await within(panel).findByTestId('owed-total')).toHaveTextContent('$10,000.00')
  expect(within(panel).getByTestId('owed-overdue')).toHaveTextContent('$9,180.00 of it is overdue, on 4 invoices')
  expect(within(panel).getByText('31 to 60 days').parentElement).toHaveTextContent('31 to 60 days$2,000.00')
  expect(within(panel).getByRole('img')).toHaveAccessibleName(/Over 90 days \$3,000.00/)
})

test('says when nothing is owed', async () => {
  fakeApi({
    'GET /dashboard': makeDashboard(),
    'GET /invoices/dashboard': makeInvoiceDashboard({ owed_cents: 0, overdue_cents: 0, overdue_count: 0 }),
  })
  renderApp('/')
  const panel = await screen.findByRole('region', { name: 'What customers owe' })
  expect(await within(panel).findByText('Nothing is owed.')).toBeInTheDocument()
  expect(within(panel).queryByRole('img')).not.toBeInTheDocument()
})
