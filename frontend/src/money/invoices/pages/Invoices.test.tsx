import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, renderApp } from '../../../test-utils'
import { makeInvoice } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

test('lists every invoice with the strip of totals, and has no Add, Edit or Delete', async () => {
  fakeApi({
    'GET /invoices': {
      invoices: [
        makeInvoice({ id: 8, status: 'draft', display_status: 'draft', number: null, owed_cents: null }),
        makeInvoice({ display_status: 'overdue', owed_cents: 530 }),
      ],
      owed_cents: 530,
      overdue_cents: 530,
      invoiced_cents: 1200,
    },
  })
  renderApp('/invoices')
  const table = await screen.findByRole('region', { name: 'Invoices' })
  const strip = screen.getByRole('region', { name: 'Invoice totals' })
  expect(within(strip).getByText('Still owed').nextSibling).toHaveTextContent('$5.30')
  expect(within(strip).getByText('Overdue').nextSibling).toHaveTextContent('$5.30')
  const rows = within(table).getAllByRole('row')
  expect(rows[1]).toHaveTextContent('Draft')
  expect(within(rows[1]).getByRole('link', { name: 'Draft' })).toHaveAttribute('href', '/invoices/8')
  expect(rows[2]).toHaveTextContent('INV-0042AcmeAcme renewalOverdueDec 1, 2026 ESTDec 31, 2026 EST$6.30$5.30')
  expect(within(table).queryByRole('button', { name: /Add|Edit|Delete/ })).not.toBeInTheDocument()
})

test('the empty list says where invoices come from', async () => {
  fakeApi({ 'GET /invoices': { invoices: [], owed_cents: 0, overdue_cents: 0, invoiced_cents: 0 } })
  renderApp('/invoices')
  expect(await screen.findByText("Invoices are made from a won deal's page.")).toBeInTheDocument()
})
