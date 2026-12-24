import { screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ADDED_BY, fakeApi, makeProduct, renderApp } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

test('shows the price, who added it and who last changed it, with Edit and Archive', async () => {
  fakeApi({ 'GET /products/1': makeProduct() })
  renderApp('/products/1')
  expect(await screen.findByRole('heading', { name: 'Training day', level: 1 })).toBeInTheDocument()
  expect(screen.getByText('$1,850.00')).toBeInTheDocument()
  expect(screen.getByText(ADDED_BY)).toBeInTheDocument()
  expect(screen.getByText('nina@acme.com')).toBeInTheDocument()
  expect(screen.getByText('One trainer on site')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Edit Training day' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Archive Training day' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
})

test('an archived product shows the chip and can only be restored', async () => {
  const api = fakeApi({
    'GET /products/1': makeProduct({ archived: true }),
    'POST /products/1/restore': makeProduct(),
  })
  const { user } = renderApp('/products/1')
  expect(await screen.findByRole('heading', { name: 'Training day Archived', level: 1 })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Edit Training day' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Restore Training day' }))
  expect(api.sent('POST', '/products/1/restore')).toHaveLength(1)
})

test('a missing product says so', async () => {
  fakeApi({})
  renderApp('/products/9')
  expect(await screen.findByText("This product doesn't exist")).toBeInTheDocument()
})
