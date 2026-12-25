import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeOrganization, refuse, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const acme = makeOrganization()

test('lists organizations with their time zone label', async () => {
  fakeApi({ 'GET /organizations': [acme] })
  renderApp('/organizations')
  expect(screen.getByText('Loading organizations...')).toBeInTheDocument()
  const row = (await screen.findByRole('link', { name: 'Acme' })).closest('tr') as HTMLElement
  expect(within(row).getByText('US Eastern')).toBeInTheDocument()
  expect(within(row).getByText('Retail')).toBeInTheDocument()
})

test('adding an organization saves it and closes the dialog', async () => {
  const api = fakeApi({ 'GET /organizations': [acme], 'POST /organizations': makeOrganization({ id: 2 }) })
  const { user } = renderApp('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Add organization' }))
  const dialog = screen.getByRole('dialog', { name: 'Add organization' })
  await user.type(within(dialog).getByLabelText(/name/i), 'Globex')
  await user.type(within(dialog).getByLabelText('Website'), ' globex.com ')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/organizations')[0].body).toEqual({
    name: 'Globex',
    website: 'globex.com',
    industry: null,
    notes: null,
    time_zone: 'America/New_York',
    type: 'customer',
  })
})

test('a name is required, and a refused save shows its reason', async () => {
  fakeApi({ 'GET /organizations': [acme], 'PUT /organizations/1': refuse('That name is taken.', 'name') })
  const { user } = renderApp('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Edit Acme' }))
  const dialog = screen.getByRole('dialog', { name: 'Edit Acme' })
  const name = within(dialog).getByLabelText(/name/i)
  await user.clear(name)
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()
  await user.type(name, 'Initech')
  await user.selectOptions(within(dialog).getByLabelText(/time zone/i), 'US Eastern')
  await user.type(within(dialog).getByLabelText('Industry'), 'Software')
  await user.type(within(dialog).getByLabelText('Notes'), 'Big account')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(await within(dialog).findByText('That name is taken.')).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('deleting says what happens to linked records', async () => {
  const api = fakeApi({
    'GET /organizations': [acme],
    'GET /organizations/1/delete-preview': { contacts: 2, deals: 1, activities: 3 },
    'DELETE /organizations/1': {},
  })
  const { user } = renderApp('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme' }))
  const confirm = screen.getByRole('alertdialog', { name: 'Delete Acme?' })
  expect(await within(confirm).findByText(/Its 2 contacts stay but lose their organization/)).toHaveTextContent(
    'Its 1 deal and their 3 activities are deleted.',
  )
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(api.sent('DELETE', '/organizations/1')).toHaveLength(1)
})

test('deleting an organization with nothing linked says so', async () => {
  fakeApi({
    'GET /organizations': [acme],
    'GET /organizations/1/delete-preview': { contacts: 1, deals: 0, activities: 0 },
  })
  const { user } = renderApp('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme' }))
  const confirm = screen.getByRole('alertdialog')
  expect(await within(confirm).findByText(/Its 1 contact stays but loses its organization/)).toHaveTextContent(
    'It has no deals.',
  )
  await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})

test('shows each type, and the type filter works with the search', async () => {
  const supplier = makeOrganization({ id: 2, name: 'Cloudnine Software', type: 'supplier' })
  const both = makeOrganization({ id: 3, name: 'Stark Supplies', type: 'both' })
  fakeApi({ 'GET /organizations': [acme, supplier, both] })
  const { user } = renderApp('/organizations')
  const row = (await screen.findByRole('link', { name: 'Cloudnine Software' })).closest('tr') as HTMLElement
  expect(within(row).getByText('Supplier')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Supplier' }))
  expect(screen.getByRole('button', { name: 'Supplier' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.queryByRole('link', { name: 'Acme' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Stark Supplies' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Both' }))
  expect(screen.getByRole('link', { name: 'Stark Supplies' })).toBeInTheDocument()
  await user.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.queryByRole('link', { name: 'Stark Supplies' })).not.toBeInTheDocument()
})

test('the form saves the type picked', async () => {
  const api = fakeApi({ 'GET /organizations': [acme], 'PUT /organizations/1': acme })
  const { user } = renderApp('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Edit Acme' }))
  const dialog = screen.getByRole('dialog', { name: 'Edit Acme' })
  await user.selectOptions(within(dialog).getByLabelText(/type/i), 'both')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(api.sent('PUT', '/organizations/1')[0].body).toMatchObject({ type: 'both' })
})
