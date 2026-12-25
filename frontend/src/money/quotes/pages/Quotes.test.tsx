import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, renderApp } from '../../../test-utils'
import { makeQuote, makeQuoteList } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

test('shows the totals in each status and the quotes, with no Add, Edit or Delete', async () => {
  const quotes = [makeQuote({ id: 5, number: 'QT-0005', shown_status: 'expired' }), makeQuote()]
  fakeApi({ 'GET /quotes': makeQuoteList(quotes) })
  renderApp('/quotes')

  const strip = within(await screen.findByRole('region', { name: 'Quote totals before tax' }))
  expect(strip.getByText('$18,240.00')).toBeInTheDocument()
  expect(strip.getByText('3 quotes')).toBeInTheDocument()
  expect(strip.getByText('Expired')).toBeInTheDocument()

  const rows = screen.getAllByRole('row')
  expect(within(rows[1]).getByRole('link', { name: 'QT-0005' })).toHaveAttribute('href', '/quotes/5')
  expect(within(rows[1]).getByText('Expired')).toBeInTheDocument()
  expect(within(rows[2]).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute('href', '/deals/10')
  expect(within(rows[2]).getByText('Jan 23, 2027')).toBeInTheDocument()
  expect(within(rows[2]).getByText('$12,399.01')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Add|Edit|Delete/ })).not.toBeInTheDocument()
})

test('says how to make the first quote', async () => {
  fakeApi({ 'GET /quotes': makeQuoteList([]) })
  renderApp('/quotes')
  expect(await screen.findByText('No quotes yet')).toBeInTheDocument()
  expect(screen.getByText('Open a deal to create one.')).toBeInTheDocument()
})
