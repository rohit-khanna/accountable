import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ADDED_BY, fakeApi, makeContact, makeDeal, makeEntry, refuse, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const followUp = makeEntry({ follow_up_date: '2026-12-01', follow_up_state: 'overdue' })
const detail = { ...makeContact(), deals: [makeDeal({ late: true })], timeline: [followUp] }

test('shows the details, deals and timeline', async () => {
  fakeApi({ 'GET /contacts/5': detail })
  renderApp('/contacts/5')
  expect(await screen.findByRole('heading', { name: /Jane Doe/, level: 1 })).toHaveTextContent('Qualified')
  expect(screen.getByRole('link', { name: 'jane@acme.com' })).toHaveAttribute('href', 'mailto:jane@acme.com')
  expect(screen.getByText('Added by').nextSibling).toHaveTextContent(ADDED_BY)
  const deals = screen.getByRole('list', { name: 'Deals' })
  expect(within(deals).getByRole('link', { name: 'Acme renewal' })).toHaveAttribute('href', '/deals/10')
  expect(deals).toHaveTextContent('Late')
  expect(screen.getByRole('list', { name: 'Timeline' })).toHaveTextContent('Overdue')
})

test('a contact with no organization, email or deals', async () => {
  fakeApi({
    'GET /contacts/5': { ...detail, organization_id: null, organization_name: null, email: null, deals: [] },
  })
  renderApp('/contacts/5')
  expect(await screen.findByText('Not the main contact on any deal.')).toBeInTheDocument()
  expect(screen.getAllByText('Not set')).toHaveLength(2)
})

test('a missing contact says it does not exist', async () => {
  fakeApi({})
  renderApp('/contacts/99')
  expect(await screen.findByText("This contact doesn't exist")).toBeInTheDocument()
})

test('logging an activity saves it on this contact', async () => {
  const api = fakeApi({ 'GET /contacts/5': detail, 'POST /activities': followUp })
  const { user } = renderApp('/contacts/5')
  await user.click(await screen.findByRole('button', { name: 'Log activity' }))
  const dialog = screen.getByRole('dialog', { name: 'Log activity' })
  await user.type(within(dialog).getByLabelText(/description/i), 'Sent the quote')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/activities')[0].body).toMatchObject({
    contact_id: 5,
    deal_id: null,
    description: 'Sent the quote',
  })
})

test('editing and deleting an activity from the timeline', async () => {
  const api = fakeApi({ 'GET /contacts/5': detail, 'PUT /activities/100': followUp, 'DELETE /activities/100': {} })
  const { user } = renderApp('/contacts/5')
  await user.click(await screen.findByRole('button', { name: 'Edit call: Called about the budget' }))
  const dialog = screen.getByRole('dialog', { name: 'Edit activity' })
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(api.sent('PUT', '/activities/100')).toHaveLength(1)

  await user.click(screen.getByRole('button', { name: 'Delete call: Called about the budget' }))
  const confirm = screen.getByRole('alertdialog', { name: /^Delete this call from .*Dec.*9.*\?$/ })
  expect(confirm).toHaveTextContent('This activity is deleted for good.')
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(api.sent('DELETE', '/activities/100')).toHaveLength(1)
})

test('marking a follow-up done, and an error when it fails', async () => {
  let fail = false
  const api = fakeApi({
    'GET /contacts/5': detail,
    'POST /activities/100/done': () => (fail ? refuse('The server is busy.') : followUp),
  })
  const { user } = renderApp('/contacts/5')
  const box = await screen.findByRole('checkbox', { name: 'Done' })
  await user.click(box)
  expect(api.sent('POST', '/activities/100/done')[0].body).toEqual({ done: true })
  fail = true
  await user.click(box)
  expect(await screen.findByRole('alert')).toHaveTextContent('The server is busy.')
})

test('add deal starts with this contact as the main contact', async () => {
  fakeApi({ 'GET /contacts/5': detail })
  const { user } = renderApp('/contacts/5')
  await user.click(await screen.findByRole('button', { name: 'Add deal' }))
  expect(within(screen.getByRole('dialog')).getByLabelText(/main contact/i)).toHaveValue('5')
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
  await user.click(screen.getByRole('button', { name: 'Edit Jane Doe' }))
  expect(screen.getByRole('dialog', { name: 'Edit Jane Doe' })).toBeInTheDocument()
})

test('deleting the contact goes back to the list', async () => {
  fakeApi({
    'GET /contacts/5': detail,
    'GET /contacts/5/delete-preview': { deals: 1, activities: 1 },
    'DELETE /contacts/5': {},
  })
  const { user } = renderApp('/contacts/5')
  await user.click(await screen.findByRole('button', { name: 'Delete Jane Doe' }))
  const confirm = screen.getByRole('alertdialog')
  await within(confirm).findByText(/1 deal stays/)
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(await screen.findByRole('heading', { name: 'Contacts', level: 1 })).toBeInTheDocument()
})
