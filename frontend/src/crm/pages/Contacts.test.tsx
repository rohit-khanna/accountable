import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeContact, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const jane = makeContact()
const sam = makeContact({ id: 6, name: 'Sam Lee', status: 'lead', organization_id: null, organization_name: null })

test('lists contacts and filters them by status', async () => {
  fakeApi({ 'GET /contacts': [jane, sam] })
  const { user } = renderApp('/contacts')
  expect(screen.getByText('Loading contacts...')).toBeInTheDocument()
  const table = await screen.findByRole('table')
  expect(within(table).getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/1')
  expect(within(table).getAllByRole('row')).toHaveLength(3)
  await user.click(screen.getByRole('button', { name: 'Lead' }))
  expect(screen.getByRole('button', { name: 'Lead' })).toHaveAttribute('aria-pressed', 'true')
  expect(within(table).getAllByRole('row')).toHaveLength(2)
  expect(within(table).getByText('Sam Lee')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'All' }))
  expect(within(table).getAllByRole('row')).toHaveLength(3)
})

test('sorting by status follows the status order', async () => {
  fakeApi({ 'GET /contacts': [jane, sam] })
  const { user } = renderApp('/contacts')
  await user.click(await screen.findByRole('button', { name: /^Status/ }))
  const names = screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].textContent)
  expect(names).toEqual(['Sam Lee', 'Jane Doe'])
})

test('adding and editing a contact save through the API', async () => {
  const api = fakeApi({ 'GET /contacts': [jane], 'POST /contacts': jane, 'PUT /contacts/5': jane })
  const { user } = renderApp('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Add contact' }))
  let dialog = screen.getByRole('dialog', { name: 'Add contact' })
  await user.type(within(dialog).getByLabelText(/name/i), 'Ann Poe')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/contacts')[0].body).toMatchObject({ name: 'Ann Poe', status: 'lead' })

  await user.click(screen.getByRole('button', { name: 'Edit Jane Doe' }))
  dialog = screen.getByRole('dialog', { name: 'Edit Jane Doe' })
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(api.sent('PUT', '/contacts/5')).toHaveLength(1)
})

test('deleting a contact explains what happens to their deals and activities', async () => {
  const api = fakeApi({
    'GET /contacts': [jane],
    'GET /contacts/5/delete-preview': { deals: 2, activities: 1 },
    'DELETE /contacts/5': {},
  })
  const { user } = renderApp('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Delete Jane Doe' }))
  const confirm = screen.getByRole('alertdialog')
  expect(
    await within(confirm).findByText('2 deals stay, with no main contact. Their 1 activity is deleted.'),
  ).toBeInTheDocument()
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(api.sent('DELETE', '/contacts/5')).toHaveLength(1)
})

test('deleting a contact with no deals says so', async () => {
  fakeApi({ 'GET /contacts': [jane], 'GET /contacts/5/delete-preview': { deals: 0, activities: 2 } })
  const { user } = renderApp('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Delete Jane Doe' }))
  expect(
    await screen.findByText('They are not the main contact on any deal. Their 2 activities are deleted.'),
  ).toBeInTheDocument()
})
