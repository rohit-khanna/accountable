import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ADDED_BY, fakeApi, makeContact, makeDeal, makeEntry, makeOrganization, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const detail = {
  ...makeOrganization({ notes: 'Pays on time' }),
  contacts: [makeContact()],
  deals: [makeDeal({ late: true })],
  timeline: [makeEntry()],
}

test('shows the details, contacts, deals and a read-only timeline', async () => {
  fakeApi({ 'GET /organizations/1': detail })
  renderApp('/organizations/1')
  expect(await screen.findByRole('heading', { name: 'Acme', level: 1 })).toBeInTheDocument()
  expect(screen.getByText('US Eastern')).toBeInTheDocument()
  expect(screen.getByText('Pays on time')).toBeInTheDocument()
  expect(screen.getByText('Added by').nextSibling).toHaveTextContent(ADDED_BY)
  expect(within(screen.getByRole('list', { name: 'Contacts' })).getByRole('link', { name: 'Jane Doe' })).toBeVisible()
  const deals = screen.getByRole('list', { name: 'Deals' })
  expect(deals).toHaveTextContent('$12,000')
  expect(deals).toHaveTextContent('Late')
  const timeline = screen.getByRole('list', { name: 'Timeline' })
  expect(timeline).toHaveTextContent('Called about the budget')
  expect(within(timeline).queryByRole('button')).not.toBeInTheDocument()
})

test('empty lists say so, and unset details show Not set', async () => {
  fakeApi({ 'GET /organizations/1': { ...detail, website: null, contacts: [], deals: [], timeline: [] } })
  renderApp('/organizations/1')
  expect(await screen.findByText('No contacts yet.')).toBeInTheDocument()
  expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  expect(screen.getAllByText('Not set').length).toBeGreaterThan(0)
})

test('a missing organization says it does not exist', async () => {
  fakeApi({})
  renderApp('/organizations/99')
  expect(await screen.findByText("This organization doesn't exist")).toBeInTheDocument()
})

test('add contact and add deal open with the organization picked', async () => {
  fakeApi({ 'GET /organizations/1': detail })
  const { user } = renderApp('/organizations/1')
  await user.click(await screen.findByRole('button', { name: 'Add contact' }))
  let dialog = screen.getByRole('dialog', { name: 'Add contact' })
  expect(within(dialog).getByLabelText('Organization')).toHaveValue('1')
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  dialog = screen.getByRole('dialog', { name: 'Add deal' })
  expect(within(dialog).getByLabelText(/organization/i)).toHaveValue('1')
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  await user.click(screen.getByRole('button', { name: 'Edit Acme' }))
  expect(screen.getByRole('dialog', { name: 'Edit Acme' })).toBeInTheDocument()
})

test('deleting the organization goes back to the list', async () => {
  fakeApi({
    'GET /organizations/1': detail,
    'GET /organizations/1/delete-preview': { contacts: 0, deals: 0, activities: 0 },
    'DELETE /organizations/1': {},
    'GET /organizations': [],
  })
  const { user } = renderApp('/organizations/1')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme' }))
  const confirm = screen.getByRole('alertdialog')
  expect(await within(confirm).findByText('It has no contacts. It has no deals.')).toBeInTheDocument()
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(await screen.findByRole('heading', { name: 'Organizations', level: 1 })).toBeInTheDocument()
})

test('an organization another area stops from being deleted says why and offers only Close', async () => {
  const reason = "Acme can't be deleted, because it has 2 quotes and 1 invoice."
  const { sent } = fakeApi({
    'GET /organizations/1': detail,
    'GET /organizations/1/delete-preview': { contacts: 0, deals: 0, activities: 0, blocked: reason },
  })
  const { user } = renderApp('/organizations/1')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme' }))
  const confirm = screen.getByRole('alertdialog')
  expect(await within(confirm).findByText(reason)).toBeInTheDocument()
  expect(within(confirm).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  await user.click(within(confirm).getByRole('button', { name: 'Close' }))
  expect(sent('DELETE', '/organizations/1')).toEqual([])
})

test('a supplier shows its type and has no deals panel', async () => {
  fakeApi({ 'GET /organizations/1': { ...detail, type: 'supplier', deals: [] } })
  renderApp('/organizations/1')
  expect(await screen.findByText('Supplier')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Deals' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Add deal' })).not.toBeInTheDocument()
})

test('an organization of both types has a deals panel', async () => {
  fakeApi({ 'GET /organizations/1': { ...detail, type: 'both' } })
  renderApp('/organizations/1')
  expect(await screen.findByText('Both')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Deals' })).toBeInTheDocument()
})
