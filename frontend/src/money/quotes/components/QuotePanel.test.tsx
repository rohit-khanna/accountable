import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDealDetail, makeOrganization, renderApp } from '../../../test-utils'
import { makeQuote, makeQuoteList } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

test('an open deal lists its quotes and has New quote', async () => {
  fakeApi({
    'GET /deals/10': makeDealDetail({ id: 10, stage: 'negotiation' }),
    'GET /quotes?deal_id=10': makeQuoteList([makeQuote({ shown_status: 'sent' })]),
  })
  renderApp('/deals/10')
  const panel = within(await screen.findByRole('region', { name: 'Quotes' }))
  expect(await panel.findByRole('link', { name: 'QT-0004' })).toHaveAttribute('href', '/quotes/4')
  expect(panel.getByText('Sent')).toBeInTheDocument()
  expect(panel.getByText('$13,173.95')).toBeInTheDocument()
  expect(panel.getByRole('link', { name: 'New quote' })).toHaveAttribute('href', '/deals/10/quotes/new')
})

test('a closed deal has no New quote, and says when it has no quotes', async () => {
  fakeApi({
    'GET /deals/10': makeDealDetail({ id: 10, stage: 'won' }),
    'GET /quotes?deal_id=10': makeQuoteList([]),
  })
  renderApp('/deals/10')
  const panel = within(await screen.findByRole('region', { name: 'Quotes' }))
  expect(await panel.findByText('No quotes yet.')).toBeInTheDocument()
  expect(panel.queryByRole('link', { name: 'New quote' })).not.toBeInTheDocument()
})

test('an organization lists the quotes on all its deals, with each deal', async () => {
  fakeApi({
    'GET /organizations/1': { ...makeOrganization(), contacts: [], deals: [], timeline: [] },
    'GET /quotes?organization_id=1': makeQuoteList([makeQuote({ deal_name: 'Acme add-on', deal_id: 11 })]),
  })
  renderApp('/organizations/1')
  const panel = within(await screen.findByRole('region', { name: 'Quotes' }))
  expect(await panel.findByRole('link', { name: 'Acme add-on' })).toHaveAttribute('href', '/deals/11')
})
