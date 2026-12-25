import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDealDetail, makeOrganization, renderApp } from '../../../test-utils'
import { makeDraft, makeInvoice } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

const list = (invoicedCents: number) => ({
  invoices: [makeInvoice()],
  owed_cents: 630,
  overdue_cents: 0,
  invoiced_cents: invoicedCents,
})

test('a won deal shows how much is invoiced, and New invoice opens a new draft', async () => {
  const api = fakeApi({
    'GET /deals/10': makeDealDetail({ stage: 'won', value: 18000, timeline: [] }),
    'GET /invoices?deal_id=10': list(1_200_000),
    'POST /invoices': makeDraft({ id: 9 }),
    'GET /invoices/9': makeDraft({ id: 9 }),
    'GET /products': [],
    'POST /invoices/9/preview': makeDraft().document,
  })
  const { user } = renderApp('/deals/10')
  const panel = await screen.findByRole('region', { name: 'Invoices' })
  expect(within(panel).getByTestId('deal-invoiced')).toHaveTextContent(
    'Invoiced $12,000.00 of $18,000 · $6,000.00 left',
  )
  expect(within(panel).getByRole('link', { name: 'INV-0042' })).toHaveAttribute('href', '/invoices/7')
  await user.click(within(panel).getByRole('button', { name: 'New invoice' }))
  expect(await screen.findByRole('heading', { name: /Draft invoice/, level: 1 })).toBeInTheDocument()
  expect(api.sent('POST', '/invoices')[0].body).toEqual({ deal_id: 10 })
})

test('a fully invoiced deal has no New invoice button', async () => {
  fakeApi({
    'GET /deals/10': makeDealDetail({ stage: 'won', value: 12000, timeline: [] }),
    'GET /invoices?deal_id=10': list(1_200_000),
  })
  renderApp('/deals/10')
  const panel = await screen.findByRole('region', { name: 'Invoices' })
  expect(within(panel).queryByRole('button', { name: 'New invoice' })).not.toBeInTheDocument()
})

test('an open deal has no Invoices panel', async () => {
  const api = fakeApi({ 'GET /deals/10': makeDealDetail({ timeline: [] }) })
  renderApp('/deals/10')
  await screen.findByRole('heading', { name: /Acme renewal/, level: 1 })
  expect(screen.queryByRole('region', { name: 'Invoices' })).not.toBeInTheDocument()
  expect(api.sent('GET', '/invoices?deal_id=10')).toHaveLength(0)
})

test('an organization shows the invoices of its deals, with a Deal column', async () => {
  fakeApi({
    'GET /organizations/1': { ...makeOrganization(), contacts: [], deals: [], timeline: [] },
    'GET /invoices?organization_id=1': list(600),
  })
  renderApp('/organizations/1')
  const panel = await screen.findByRole('region', { name: 'Invoices' })
  expect(within(panel).getByRole('columnheader', { name: 'Deal' })).toBeInTheDocument()
  expect(within(panel).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute('href', '/deals/10')
})
