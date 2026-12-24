import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  fakeApi,
  hasChanged,
  makeContact,
  makeDealDetail,
  makeEntry,
  makeOrganization,
  refuse,
  renderApp,
} from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const NOTICE = 'This record has changed since you opened it.'
const contactPage = { ...makeContact(), deals: [], timeline: [makeEntry()] }

/** Each form: where to open it, the field to change, and the record as someone else left it. */
const FORMS = [
  {
    form: 'organization',
    page: '/organizations/1',
    record: { ...makeOrganization(), contacts: [], deals: [], timeline: [] },
    editButton: 'Edit Acme',
    put: '/organizations/1',
    label: /^name/i,
    field: 'name',
    latest: makeOrganization({ name: 'Theirs', version: 4 }),
  },
  {
    form: 'contact',
    page: '/contacts/5',
    record: contactPage,
    editButton: 'Edit Jane Doe',
    put: '/contacts/5',
    label: /^name/i,
    field: 'name',
    latest: makeContact({ name: 'Theirs', version: 4 }),
  },
  {
    form: 'deal',
    page: '/deals/10',
    record: makeDealDetail(),
    editButton: 'Edit Acme renewal',
    put: '/deals/10',
    label: /^name/i,
    field: 'name',
    latest: makeDealDetail({ name: 'Theirs', version: 4 }),
  },
  {
    form: 'activity',
    page: '/contacts/5',
    record: contactPage,
    editButton: 'Edit call: Called about the budget',
    put: '/activities/100',
    label: /^description/i,
    field: 'description',
    latest: makeEntry({ description: 'Theirs', version: 4 }),
  },
]

/** Opens the form, types "Mine" and saves, when someone else has already changed the record. */
async function saveOverAChange({ page, record, editButton, put, label, latest }: (typeof FORMS)[number]) {
  const backend = fakeApi({
    [`GET ${page}`]: record,
    [`PUT ${put}`]: (body: { version: number | null }) =>
      body.version === null || body.version === latest.version ? latest : hasChanged(latest),
  })
  const { user } = renderApp(page)
  await user.click(await screen.findByRole('button', { name: editButton }))
  const dialog = screen.getByRole('dialog')
  const field = within(dialog).getByLabelText(label)
  await user.clear(field)
  await user.type(field, 'Mine')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent(NOTICE)
  expect(within(dialog).getAllByText(NOTICE)).toHaveLength(1)
  return { user, dialog, saves: () => backend.sent('PUT', put).map((c) => c.body as Record<string, unknown>) }
}

test.each(FORMS)('$form form: "Load the latest" replaces the fields, and then it saves', async (form) => {
  const { user, dialog, saves } = await saveOverAChange(form)
  await user.click(within(dialog).getByRole('button', { name: 'Load the latest' }))
  expect(within(dialog).getByLabelText(form.label)).toHaveValue('Theirs')
  expect(within(dialog).queryByText(NOTICE)).not.toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(saves().map((b) => b.version)).toEqual([3, 4])
})

test.each(FORMS)('$form form: "Save anyway" sends what is in the form now', async (form) => {
  const { user, dialog, saves } = await saveOverAChange(form)
  await user.type(within(dialog).getByLabelText(form.label), ' again')
  await user.click(within(dialog).getByRole('button', { name: 'Save anyway' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(saves()[1]).toMatchObject({ [form.field]: 'Mine again', version: null })
})

test('"Save anyway" with a mistake in the form does not make the next plain save overwrite', async () => {
  const { user, dialog, saves } = await saveOverAChange(FORMS[0])
  const name = within(dialog).getByLabelText(/^name/i)
  await user.clear(name)
  await user.click(within(dialog).getByRole('button', { name: 'Save anyway' }))
  expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()
  await user.type(name, 'Mine')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(saves().map((b) => b.version)).toEqual([3, 3]))
})

test('any other error still shows in the form', async () => {
  fakeApi({ 'GET /deals/10': makeDealDetail(), 'PUT /deals/10': refuse('The server is busy.') })
  const { user } = renderApp('/deals/10')
  await user.click(await screen.findByRole('button', { name: 'Edit Acme renewal' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('The server is busy.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save anyway' })).not.toBeInTheDocument()
})
