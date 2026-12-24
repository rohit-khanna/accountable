import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeContact, makeDeal, makeOrganization, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const renewal = makeDeal({ late: true })
const pilot = makeDeal({ id: 11, name: 'Pilot', stage: 'new', main_contact_id: null, main_contact_name: null })

test('lists deals with their figures, chips and links', async () => {
  fakeApi({ 'GET /deals': [renewal, pilot] })
  const { user } = renderApp('/deals')
  expect(screen.getByText('Loading deals...')).toBeInTheDocument()
  const row = (await screen.findByRole('link', { name: 'Acme renewal' })).closest('tr') as HTMLElement
  expect(row).toHaveTextContent('$12,000')
  expect(row).toHaveTextContent('50%')
  expect(row).toHaveTextContent('$6,000')
  expect(row).toHaveTextContent('Late')
  expect(within(row).getByRole('link', { name: 'Jane Doe' })).toHaveAttribute('href', '/contacts/5')
  await user.click(screen.getByRole('button', { name: /^Stage/ }))
  const first = screen.getAllByRole('row')[1]
  expect(first).toHaveTextContent('Pilot')
})

test('adding a deal checks the fields, then saves', async () => {
  const api = fakeApi({ 'GET /deals': [renewal], 'POST /deals': renewal })
  const { user } = renderApp('/deals')
  await user.click(await screen.findByRole('button', { name: 'Add deal' }))
  const dialog = screen.getByRole('dialog', { name: 'Add deal' })
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()
  expect(within(dialog).getByText('Pick an organization.')).toBeInTheDocument()
  await user.type(within(dialog).getByLabelText(/^name/i), 'Expansion')
  await user.selectOptions(within(dialog).getByLabelText(/organization/i), 'Acme')
  await user.type(within(dialog).getByLabelText(/value/i), '5000')
  await user.type(within(dialog).getByLabelText(/probability/i), '150')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(within(dialog).getByText('Enter a whole number from 0 to 100.')).toBeInTheDocument()
  await user.clear(within(dialog).getByLabelText(/probability/i))
  await user.selectOptions(within(dialog).getByLabelText(/main contact/i), 'Jane Doe')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/deals')[0].body).toMatchObject({
    name: 'Expansion',
    organization_id: 1,
    value: 5000,
    probability: null,
    main_contact_id: 5,
  })
})

test('a main contact from another organization shows a warning', async () => {
  fakeApi({
    'GET /deals': [renewal],
    'GET /organizations': [makeOrganization(), makeOrganization({ id: 2, name: 'Globex' })],
    'GET /contacts': [
      makeContact(),
      makeContact({ id: 7, name: 'Lone Wolf', organization_id: null, organization_name: null }),
    ],
  })
  const { user } = renderApp('/deals')
  await user.click(await screen.findByRole('button', { name: 'Edit Acme renewal' }))
  const dialog = screen.getByRole('dialog', { name: 'Edit Acme renewal' })
  await user.selectOptions(within(dialog).getByLabelText(/organization/i), 'Globex')
  expect(within(dialog).getByRole('status')).toHaveTextContent('Jane Doe works at Acme, not Globex.')
  expect(within(dialog).getByRole('group', { name: 'Other contacts' })).toBeInTheDocument()
})

test('deleting a deal mentions deals reopened from it', async () => {
  const api = fakeApi({
    'GET /deals': [renewal],
    'GET /deals/10/delete-preview': { activities: 1, reopened: 2 },
    'DELETE /deals/10': {},
  })
  const { user } = renderApp('/deals')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme renewal' }))
  const confirm = screen.getByRole('alertdialog')
  expect(
    await within(confirm).findByText('Its 1 activity is deleted. 2 deals reopened from it stay and lose their link.'),
  ).toBeInTheDocument()
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(api.sent('DELETE', '/deals/10')).toHaveLength(1)
})

test('a failed delete shows the error and keeps the dialog open', async () => {
  fakeApi({
    'GET /deals': [renewal],
    'GET /deals/10/delete-preview': { activities: 0, reopened: 1 },
  })
  const { user } = renderApp('/deals')
  await user.click(await screen.findByRole('button', { name: 'Delete Acme renewal' }))
  const confirm = screen.getByRole('alertdialog')
  expect(
    await within(confirm).findByText('Its 0 activities are deleted. 1 deal reopened from it stays and loses its link.'),
  ).toBeInTheDocument()
  await user.click(within(confirm).getByRole('button', { name: 'Delete' }))
  expect(await within(confirm).findByText('No fake for DELETE /deals/10')).toBeInTheDocument()
})
