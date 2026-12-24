import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ADDED_BY, fakeApi, makeDealDetail, makeEntry, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const detail = makeDealDetail({ late: true, timeline: [makeEntry({ deal_id: 10, deal_name: 'Acme renewal' })] })

test('shows the deal details and timeline', async () => {
  fakeApi({ 'GET /deals/10': detail })
  renderApp('/deals/10')
  const heading = await screen.findByRole('heading', { name: /Acme renewal/, level: 1 })
  expect(heading).toHaveTextContent('Proposal')
  expect(heading).toHaveTextContent('Late')
  expect(screen.getByRole('link', { name: 'Jane Doe' })).toHaveAttribute('href', '/contacts/5')
  expect(screen.getByText('$6,000')).toBeInTheDocument()
  expect(screen.getByText('Added by').nextSibling).toHaveTextContent(ADDED_BY)
  expect(screen.queryByText('Actual close date')).not.toBeInTheDocument()
})

test('a closed, reopened-from deal shows its close date and source', async () => {
  fakeApi({
    'GET /deals/10': makeDealDetail({
      stage: 'won',
      actual_close_date: '2026-12-02',
      planned_close_date: null,
      main_contact_id: null,
      reopened_from_id: 3,
      reopened_from_name: 'Old renewal',
    }),
  })
  renderApp('/deals/10')
  expect(await screen.findByText('Actual close date')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Old renewal' })).toHaveAttribute('href', '/deals/3')
})

test('a missing deal says it does not exist', async () => {
  fakeApi({})
  renderApp('/deals/99')
  expect(await screen.findByText("This deal doesn't exist")).toBeInTheDocument()
})

test('logging an activity saves it on this deal', async () => {
  const api = fakeApi({ 'GET /deals/10': detail, 'POST /activities': makeEntry() })
  const { user } = renderApp('/deals/10')
  await user.click(await screen.findByRole('button', { name: 'Log activity' }))
  const dialog = screen.getByRole('dialog', { name: 'Log activity' })
  await user.type(within(dialog).getByLabelText(/description/i), 'Demo booked')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(api.sent('POST', '/activities')[0].body).toMatchObject({ contact_id: null, deal_id: 10 })
})

test('editing a closed deal back to an open stage asks before reopening', async () => {
  const won = makeDealDetail({ stage: 'won', actual_close_date: '2026-12-02' })
  const api = fakeApi({
    'GET /deals/10': won,
    'POST /deals/10/reopen': makeDealDetail({ id: 12 }),
    'GET /deals/12': detail,
  })
  const { user } = renderApp('/deals/10')
  await user.click(await screen.findByRole('button', { name: 'Edit Acme renewal' }))
  const dialog = screen.getByRole('dialog', { name: 'Edit Acme renewal' })
  await user.selectOptions(within(dialog).getByLabelText(/stage/i), 'Qualified')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  const confirm = screen.getByRole('alertdialog', { name: 'Reopen Acme renewal?' })
  await user.click(within(confirm).getByRole('button', { name: 'Reopen as a new deal' }))
  expect(api.sent('POST', '/deals/10/reopen')[0].body).toMatchObject({ stage: 'qualified' })
  await waitFor(() => expect(api.sent('GET', '/deals/12')).toHaveLength(1))
})

test('saving an edit updates the deal', async () => {
  const api = fakeApi({ 'GET /deals/10': detail, 'PUT /deals/10': detail })
  const { user } = renderApp('/deals/10')
  await user.click(await screen.findByRole('button', { name: 'Edit Acme renewal' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
  expect(api.sent('PUT', '/deals/10')).toHaveLength(1)
})

test('deleting the deal goes back to the list', async () => {
  fakeApi({
    'GET /deals/10': detail,
    'GET /deals/10/delete-preview': { activities: 1, reopened: 0 },
    'DELETE /deals/10': {},
    'GET /deals': [],
  })
  const { user } = renderApp('/deals/10')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme renewal' }))
  const confirm = screen.getByRole('alertdialog')
  await within(confirm).findByText('Its 1 activity is deleted.')
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(await screen.findByRole('heading', { name: 'Deals', level: 1 })).toBeInTheDocument()
})

test('a deal another area stops from being deleted says why and offers only Close', async () => {
  const reason = "Acme renewal can't be deleted, because it has 1 quote."
  const { sent } = fakeApi({
    'GET /deals/10': detail,
    'GET /deals/10/delete-preview': { activities: 1, reopened: 0, blocked: reason },
  })
  const { user } = renderApp('/deals/10')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme renewal' }))
  const confirm = screen.getByRole('alertdialog')
  expect(await within(confirm).findByText(reason)).toBeInTheDocument()
  expect(within(confirm).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  await user.click(within(confirm).getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(sent('DELETE', '/deals/10')).toEqual([])
})
