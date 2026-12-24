import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeProduct, refuse, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const training = makeProduct()
const legacy = makeProduct({ id: 2, name: 'Legacy license', price_cents: 95_000, archived: true })

const rowOf = async (name: string) => (await screen.findByRole('link', { name })).closest('tr') as HTMLElement

test('lists active products with their price, and shows archived ones only when asked', async () => {
  fakeApi({ 'GET /products': [legacy, training] })
  const { user } = renderApp('/products')
  expect(screen.getByText('Loading products...')).toBeInTheDocument()
  const row = await rowOf('Training day')
  expect(within(row).getByText('$1,850.00')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Legacy license' })).not.toBeInTheDocument()

  const toggle = screen.getByRole('button', { name: 'Show archived' })
  await user.click(toggle)
  expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const archived = await rowOf('Legacy license')
  expect(within(archived).getByText('Archived')).toBeInTheDocument()
  expect(within(archived).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument()
  expect(within(archived).getByRole('button', { name: 'Restore Legacy license' })).toBeInTheDocument()
})

test('the table search only looks at the products shown', async () => {
  fakeApi({ 'GET /products': [legacy, training] })
  const { user } = renderApp('/products')
  await rowOf('Training day')
  await user.type(screen.getByPlaceholderText('Search products'), 'legacy')
  expect(screen.getByText('Nothing matches your search')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Show archived' }))
  expect(await rowOf('Legacy license')).toBeInTheDocument()
})

test('archiving and restoring send at once, without a question', async () => {
  const api = fakeApi({
    'GET /products': [legacy, training],
    'POST /products/1/archive': { ...training, archived: true },
    'POST /products/2/restore': { ...legacy, archived: false },
  })
  const { user } = renderApp('/products')
  await user.click(within(await rowOf('Training day')).getByRole('button', { name: 'Archive Training day' }))
  await user.click(screen.getByRole('button', { name: 'Show archived' }))
  await user.click(within(await rowOf('Legacy license')).getByRole('button', { name: 'Restore Legacy license' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/products/1/archive')).toHaveLength(1)
  expect(api.sent('POST', '/products/2/restore')).toHaveLength(1)
})

test('a failed archive says why', async () => {
  fakeApi({ 'GET /products': [training], 'POST /products/1/archive': refuse('The server is busy.') })
  const { user } = renderApp('/products')
  await user.click(within(await rowOf('Training day')).getByRole('button', { name: 'Archive Training day' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('The server is busy.')
})

test('adding a product sends its price in cents', async () => {
  const api = fakeApi({ 'GET /products': [], 'POST /products': makeProduct({ id: 3 }) })
  const { user } = renderApp('/products')
  await user.click(await screen.findByRole('button', { name: 'Add product' }))
  const dialog = screen.getByRole('dialog', { name: 'Add product' })
  await user.type(within(dialog).getByLabelText(/name/i), ' Webinar seat ')
  await user.type(within(dialog).getByLabelText(/unit price/i), '$49.5')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/products')[0].body).toEqual({ name: 'Webinar seat', description: null, price_cents: 4950 })
})

test('the form checks the name and the price, and shows a refused save', async () => {
  const api = fakeApi({
    'GET /products': [training],
    'PUT /products/1': refuse('A product called Webinar seat already exists.', 'name'),
  })
  const { user } = renderApp('/products')
  await user.click(within(await rowOf('Training day')).getByRole('button', { name: 'Edit Training day' }))
  const dialog = screen.getByRole('dialog', { name: 'Edit Training day' })
  const name = within(dialog).getByLabelText(/name/i)
  const price = within(dialog).getByLabelText(/unit price/i)
  expect(price).toHaveValue('1850.00')
  await user.clear(name)
  await user.clear(price)
  await user.type(price, '18.505')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()
  expect(within(dialog).getByText('Enter a price in dollars and cents, such as 49.50.')).toBeInTheDocument()
  expect(api.sent('PUT', '/products/1')).toHaveLength(0)

  await user.type(name, 'Webinar seat')
  await user.clear(price)
  await user.type(price, '49.50')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(await within(dialog).findByText('A product called Webinar seat already exists.')).toBeInTheDocument()
  expect(api.sent('PUT', '/products/1')[0].body).toEqual({
    name: 'Webinar seat',
    description: 'One trainer on site',
    price_cents: 4950,
    version: 1,
  })
})
