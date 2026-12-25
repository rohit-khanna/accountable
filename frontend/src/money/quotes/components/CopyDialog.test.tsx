import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, renderApp } from '../../../test-utils'
import { makeQuoteDetail } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

const closedQuote = makeQuoteDetail({ status: 'declined', shown_status: 'declined', deal_stage: 'lost' })

test('a quote on an open deal is copied at once and the copy opens', async () => {
  const api = fakeApi({
    'GET /quotes/4': makeQuoteDetail({ status: 'sent', shown_status: 'sent' }),
    'POST /quotes/4/copy': makeQuoteDetail({ id: 7, number: 'QT-0007' }),
    'GET /quotes/7': makeQuoteDetail({ id: 7, number: 'QT-0007', status: 'sent', shown_status: 'sent' }),
  })
  const { user, router } = renderApp('/quotes/4')
  await user.click(await screen.findByRole('button', { name: 'Copy' }))
  expect(api.sent('POST', '/quotes/4/copy')[0].body).toEqual({ deal_id: null })
  await vi.waitFor(() => expect(router.state.location.pathname).toBe('/quotes/7'))
})

test('a quote on a closed deal asks which open deal the copy goes on', async () => {
  const api = fakeApi({
    'GET /quotes/4': closedQuote,
    'GET /quotes/4/copy-targets': {
      deal_open: false,
      organization_name: 'Acme Corp',
      deals: [
        { id: 11, name: 'Acme add-on', stage: 'qualified' },
        { id: 12, name: 'Acme support', stage: 'proposal' },
      ],
    },
    'POST /quotes/4/copy': makeQuoteDetail({ id: 7 }),
    'GET /quotes/7': makeQuoteDetail({ id: 7, status: 'sent', shown_status: 'sent' }),
  })
  const { user } = renderApp('/quotes/4')
  await user.click(await screen.findByRole('button', { name: 'Copy' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Copy QT-0004' }))
  expect(
    await dialog.findByText('Acme renewal is Lost, so the copy goes on another open deal at Acme Corp.'),
  ).toBeInTheDocument()
  await user.click(dialog.getByRole('radio', { name: /Acme support/ }))
  await user.click(dialog.getByRole('button', { name: 'Copy' }))
  expect(api.sent('POST', '/quotes/4/copy')[0].body).toEqual({ deal_id: 12 })
})

test('says so when the organization has no open deal', async () => {
  const api = fakeApi({
    'GET /quotes/4': closedQuote,
    'GET /quotes/4/copy-targets': { deal_open: false, organization_name: 'Acme Corp', deals: [] },
  })
  const { user } = renderApp('/quotes/4')
  await user.click(await screen.findByRole('button', { name: 'Copy' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Copy QT-0004' }))
  expect(await dialog.findByText('Acme Corp has no open deal to copy this quote to.')).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Close' }))
  expect(api.sent('POST', '/quotes/4/copy')).toHaveLength(0)
})
