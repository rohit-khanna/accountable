import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, Reply, renderApp } from '../../../test-utils'
import { makeDocument, makeDraft, makeInvoiceDetail, PRODUCTS } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

test('a draft shows its form beside the preview, and Save sends the lines without totals', async () => {
  const api = fakeApi({
    'GET /invoices/7': makeDraft(),
    'GET /products': PRODUCTS,
    'POST /invoices/7/preview': makeDocument({ number: null }),
    'PUT /invoices/7': makeDraft({ version: 3 }),
  })
  const { user } = renderApp('/invoices/7')
  expect(await screen.findByRole('heading', { name: /Draft invoice/, level: 1 })).toBeInTheDocument()
  expect(screen.getByRole('article', { name: 'INVOICE draft' })).toBeInTheDocument()
  expect(screen.getByTestId('left-to-invoice')).toHaveTextContent(
    'This invoice: $6.00 before tax. Left to invoice on this deal: $11,994.00 of $12,000.00.',
  )
  expect(screen.getByText(/Issuing gives the invoice its number/)).toHaveTextContent(
    'Jan 9, 2027 EST as the due date (30 days)',
  )
  // Archived products can't be picked.
  const picker = await screen.findByRole('combobox', { name: 'Line 1 product' })
  await screen.findByRole('option', { name: 'Setup' })
  expect(within(picker).queryByRole('option', { name: 'Old license' })).not.toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Add a line' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Line 2 product' }), 'Setup')
  expect(screen.getByRole('textbox', { name: 'Line 2 unit price' })).toHaveValue('2.50')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await vi.waitFor(() => expect(api.sent('PUT', '/invoices/7')).toHaveLength(1))
  expect(api.sent('PUT', '/invoices/7')[0].body).toEqual({
    version: 2,
    note: null,
    lines: [
      { product_id: 1, name: 'Training day', description: null, quantity: 2, unit_price_cents: 300 },
      { product_id: 2, name: 'Setup', description: 'Half a day', quantity: 1, unit_price_cents: 250 },
    ],
  })
  // The live preview asked the backend for its totals.
  await vi.waitFor(() => expect(api.sent('POST', '/invoices/7/preview').length).toBeGreaterThan(0))
})

test('Issue sends the form to issue, and a refusal shows above the form', async () => {
  const api = fakeApi({
    'GET /invoices/7': makeDraft(),
    'GET /products': PRODUCTS,
    'POST /invoices/7/preview': makeDocument({ number: null }),
    'POST /invoices/7/issue': new Reply(422, { detail: 'Add at least one line before issuing.', field: null }),
  })
  const { user } = renderApp('/invoices/7')
  await user.click(await screen.findByRole('button', { name: 'Remove line 1' }))
  await user.click(screen.getByRole('button', { name: 'Issue' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Add at least one line before issuing.')
  expect(api.sent('POST', '/invoices/7/issue')[0].body).toEqual({ version: 2, note: null, lines: [] })
})

test('an issued invoice shows its payments and the paid bar, with Void hidden once it has payments', async () => {
  const payment = {
    id: 3,
    paid_on: '2026-12-05',
    amount_cents: 100,
    method: 'card' as const,
    method_label: 'Card',
    reference: 'TR-1',
    added_by: 'sam.taylor@acme.com',
    created_at: '2026-12-05T15:00:00Z',
  }
  fakeApi({
    'GET /invoices/7': makeInvoiceDetail({
      display_status: 'part_paid',
      paid_cents: 100,
      owed_cents: 530,
      payments: [payment],
    }),
  })
  const { user } = renderApp('/invoices/7')
  expect(await screen.findByRole('heading', { name: /INV-0042/, level: 1 })).toBeInTheDocument()
  expect(screen.getAllByText('Part paid').length).toBeGreaterThan(0)
  expect(screen.getByRole('button', { name: 'Record payment' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Void' })).not.toBeInTheDocument()
  const payments = screen.getByRole('table', { name: 'Payments' })
  expect(within(payments).getByText('Dec 5, 2026 EST')).toBeInTheDocument()
  await user.click(within(payments).getByRole('button', { name: 'Delete the payment of $1.00' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent(
    'Delete the payment of $1.00 from Dec 5, 2026? INV-0042 will owe $6.30 again.',
  )
})

test('a paid invoice has no Record payment', async () => {
  fakeApi({ 'GET /invoices/7': makeInvoiceDetail({ status: 'paid', display_status: 'paid', owed_cents: 0 }) })
  renderApp('/invoices/7')
  await screen.findByRole('heading', { name: /INV-0042/, level: 1 })
  expect(screen.queryByRole('button', { name: 'Record payment' })).not.toBeInTheDocument()
})

test('Void asks first, then voids', async () => {
  const api = fakeApi({
    'GET /invoices/7': makeInvoiceDetail(),
    'POST /invoices/7/void': makeInvoiceDetail({ status: 'void' }),
  })
  const { user } = renderApp('/invoices/7')
  await user.click(await screen.findByRole('button', { name: 'Void' }))
  expect(screen.getByRole('alertdialog')).toHaveTextContent('It keeps its number and is marked VOID.')
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Void' }))
  await vi.waitFor(() => expect(api.sent('POST', '/invoices/7/void')).toHaveLength(1))
})

test('Record payment starts with what is still owed and sends the payment', async () => {
  const api = fakeApi({
    'GET /invoices/7': makeInvoiceDetail(),
    'POST /invoices/7/payments': makeInvoiceDetail(),
  })
  const { user } = renderApp('/invoices/7')
  await user.click(await screen.findByRole('button', { name: 'Record payment' }))
  const dialog = screen.getByRole('dialog', { name: 'Record payment' })
  expect(within(dialog).getByLabelText('Amount ($)', { exact: false })).toHaveValue('6.30')
  await user.selectOptions(within(dialog).getByLabelText('Method', { exact: false }), 'Check')
  await user.type(within(dialog).getByLabelText('Reference'), 'Check 1042')
  await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))
  await vi.waitFor(() => expect(api.sent('POST', '/invoices/7/payments')).toHaveLength(1))
  expect(api.sent('POST', '/invoices/7/payments')[0].body).toMatchObject({
    amount_cents: 630,
    method: 'check',
    reference: 'Check 1042',
  })
})
