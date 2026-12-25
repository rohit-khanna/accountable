import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, hasChanged, makeProduct, Reply, renderApp } from '../../../test-utils'
import { DOCUMENT, makeQuoteDetail } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

const PRODUCTS = [makeProduct()]

function buttonsOf(): string[] {
  const actions = screen.getByRole('button', { name: 'Copy' }).closest('.actions') as HTMLElement
  return within(actions)
    .getAllByRole('button')
    .map((b) => b.textContent ?? '')
}

test.each([
  ['draft', ['Save', 'Mark sent', 'Mark declined', 'Copy', 'Download PDF']],
  ['sent', ['Mark accepted', 'Mark declined', 'Copy', 'Download PDF']],
  ['expired', ['Mark declined', 'Copy', 'Download PDF']],
  ['accepted', ['Copy', 'Download PDF']],
  ['declined', ['Copy', 'Download PDF']],
] as const)('a %s quote has the buttons its status allows', async (status, buttons) => {
  fakeApi({
    'GET /quotes/4': makeQuoteDetail({ shown_status: status }),
    'GET /products': PRODUCTS,
    'POST /quotes/preview': DOCUMENT,
  })
  renderApp('/quotes/4')
  await screen.findByRole('button', { name: 'Copy' })
  expect(buttonsOf()).toEqual(buttons)
})

test('accepting asks first, with the deal value rounded up, then sends the version', async () => {
  const api = fakeApi({
    'GET /quotes/4': makeQuoteDetail({ status: 'sent', shown_status: 'sent' }),
    'POST /quotes/4/accept': makeQuoteDetail({ status: 'accepted', shown_status: 'accepted' }),
  })
  const { user } = renderApp('/quotes/4')
  await user.click(await screen.findByRole('button', { name: 'Mark accepted' }))
  const dialog = within(screen.getByRole('alertdialog', { name: 'Accept QT-0004?' }))
  expect(
    dialog.getByText('Acme renewal moves to Won with a value of $12,400, and its other open quotes are declined.'),
  ).toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Accept' }))
  expect(api.sent('POST', '/quotes/4/accept')[0].body).toEqual({ version: 2 })
})

test('a refused change shows its message in the dialog', async () => {
  const message = "QT-0004 expired on Jan 23, 2027, so it can't be accepted. Copy it to make a new quote."
  fakeApi({
    'GET /quotes/4': makeQuoteDetail({ status: 'sent', shown_status: 'sent' }),
    'POST /quotes/4/accept': new Reply(409, { detail: message, field: null }),
  })
  const { user } = renderApp('/quotes/4')
  await user.click(await screen.findByRole('button', { name: 'Mark accepted' }))
  await user.click(screen.getByRole('button', { name: 'Accept' }))
  expect(await screen.findByText(message)).toBeInTheDocument()
})

test('a change on an old version offers to load the latest', async () => {
  const latest = makeQuoteDetail({ status: 'sent', shown_status: 'sent', version: 3 })
  fakeApi({
    'GET /quotes/4': makeQuoteDetail({ status: 'sent', shown_status: 'sent' }),
    'POST /quotes/4/decline': hasChanged(latest),
  })
  const { user } = renderApp('/quotes/4')
  await user.click(await screen.findByRole('button', { name: 'Mark declined' }))
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Mark declined' }))
  expect(await screen.findByText('This record has changed since you opened it.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Load the latest' })).toBeInTheDocument()
})

test('a sent quote shows its document, and who sent it and when', async () => {
  fakeApi({
    'GET /quotes/4': makeQuoteDetail({
      status: 'sent',
      shown_status: 'sent',
      sent_by: 'sam@acme.com',
      sent_at: '2026-12-24T15:00:00Z',
    }),
  })
  renderApp('/quotes/4')
  expect(await screen.findByRole('article', { name: 'QUOTE QT-0004' })).toBeInTheDocument()
  expect(screen.getByText('Sent by sam@acme.com on Dec 24, 2026 EST')).toBeInTheDocument()
  expect(screen.queryByLabelText(/Valid until/)).not.toBeInTheDocument()
})

test('a draft saves its form with its version and shows the backend preview', async () => {
  const api = fakeApi({
    'GET /quotes/4': makeQuoteDetail(),
    'GET /products': PRODUCTS,
    'POST /quotes/preview': DOCUMENT,
    'PUT /quotes/4': makeQuoteDetail({ version: 3, note: 'Thanks' }),
  })
  const { user } = renderApp('/quotes/4')
  expect(await screen.findByText('$3,931.25')).toBeInTheDocument()
  await user.type(screen.getByLabelText('Note'), 'Thanks')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  const sent = api.sent('PUT', '/quotes/4')[0].body as { version: number; note: string; lines: { id: number }[] }
  expect([sent.version, sent.note, sent.lines[0].id]).toEqual([2, 'Thanks', 31])
})

test('leaving a draft with changes not saved asks first', async () => {
  fakeApi({
    'GET /quotes/4': makeQuoteDetail(),
    'GET /products': PRODUCTS,
    'POST /quotes/preview': DOCUMENT,
    'GET /deals/10': { id: 10, name: 'Acme renewal', timeline: [] },
  })
  const { user, router } = renderApp('/quotes/4')
  await user.type(await screen.findByLabelText('Note'), 'x')
  await user.click(screen.getByRole('link', { name: 'Acme renewal' }))
  const dialog = within(await screen.findByRole('alertdialog', { name: 'Leave without saving?' }))
  expect(dialog.getByText('Your changes to QT-0004 will be lost.')).toBeInTheDocument()
  await user.click(dialog.getByRole('button', { name: 'Cancel' }))
  expect(router.state.location.pathname).toBe('/quotes/4')
})
