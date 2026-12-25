import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fakeApi, renderApp } from '../../../test-utils'
import { makeBill, makeBillList, SUPPLIER } from '../test-data'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-19T20:00:00Z') })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const unpaid = makeBill()
const overdue = makeBill({
  id: 4,
  number: 'KC-118',
  supplier_name: 'Kestrel Contracting',
  status: 'overdue',
  category: 'contractors',
})
const paid = makeBill({ id: 5, number: 'CN-0999', status: 'paid', paid_date: '2026-11-20' })
const list = makeBillList([unpaid, overdue, paid])

const row = async (number: string) => (await screen.findByRole('link', { name: number })).closest('tr') as HTMLElement

test('the Money menu opens the Bills page', async () => {
  fakeApi({ 'GET /bills': list })
  const { user } = renderApp('/nowhere')
  await user.click(screen.getByRole('button', { name: 'Money' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Bills' }))
  expect(await screen.findByRole('heading', { name: 'Bills', level: 1 })).toBeInTheDocument()
})

test('the strip shows the totals, and each row its category and status', async () => {
  fakeApi({ 'GET /bills': list })
  renderApp('/bills')
  const strip = await screen.findByRole('region', { name: 'Bill totals' })
  expect(strip).toHaveTextContent('Unpaid$12,015.008 bills')
  expect(strip).toHaveTextContent('Overdue$1,262.503 bills')
  expect(strip).toHaveTextContent('Paid, last 12 months$142,204.0059 bills')
  const first = await row('CN-1001')
  expect(within(first).getByText('Software')).toBeInTheDocument()
  expect(within(first).getByText('$862.50')).toBeInTheDocument()
  expect(within(first).getByText('Dec 30, 2026 PST')).toBeInTheDocument()
  expect(within(await row('KC-118')).getByText('Overdue')).toHaveClass('chip')
})

test('unpaid rows have Edit and Mark paid, paid rows Mark unpaid, and none has Delete', async () => {
  fakeApi({ 'GET /bills': list })
  renderApp('/bills')
  const first = await row('CN-1001')
  expect(within(first).getByRole('button', { name: 'Edit CN-1001' })).toBeInTheDocument()
  expect(within(first).getByRole('button', { name: 'Mark paid CN-1001' })).toBeInTheDocument()
  const last = await row('CN-0999')
  expect(within(last).queryByRole('button', { name: 'Edit CN-0999' })).not.toBeInTheDocument()
  expect(within(last).getByRole('button', { name: 'Mark unpaid CN-0999' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument()
})

test('the filter shows unpaid (overdue included), overdue or paid bills', async () => {
  fakeApi({ 'GET /bills': list })
  const { user } = renderApp('/bills')
  await row('CN-1001')
  await user.click(screen.getByRole('button', { name: 'Unpaid' }))
  expect(screen.getByRole('link', { name: 'KC-118' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'CN-0999' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Paid' }))
  expect(screen.getByRole('link', { name: 'CN-0999' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'CN-1001' })).not.toBeInTheDocument()
})

test('Mark paid asks for the paid date, starting today in the supplier zone', async () => {
  const api = fakeApi({ 'GET /bills': list, 'POST /bills/3/paid': { ...unpaid, status: 'paid' } })
  const { user } = renderApp('/bills')
  await user.click(within(await row('CN-1001')).getByRole('button', { name: 'Mark paid CN-1001' }))
  const dialog = screen.getByRole('dialog', { name: 'Mark CN-1001 paid' })
  expect(within(dialog).getByLabelText(/paid date/i)).toHaveValue('2026-12-19')
  await user.click(within(dialog).getByRole('button', { name: 'Mark paid' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/bills/3/paid')[0].body).toEqual({ paid_date: '2026-12-19', version: 2 })
})

test('Mark unpaid happens at once', async () => {
  const api = fakeApi({ 'GET /bills': list, 'POST /bills/5/unpaid': { ...paid, status: 'unpaid' } })
  const { user } = renderApp('/bills')
  await user.click(within(await row('CN-0999')).getByRole('button', { name: 'Mark unpaid CN-0999' }))
  expect(api.sent('POST', '/bills/5/unpaid')[0].body).toEqual({ version: 2 })
})

test('adding a bill offers the suppliers and saves it', async () => {
  const api = fakeApi({ 'GET /bills': list, 'GET /bills/suppliers': [SUPPLIER], 'POST /bills': unpaid })
  const { user } = renderApp('/bills')
  await user.click(await screen.findByRole('button', { name: 'Add bill' }))
  const dialog = screen.getByRole('dialog', { name: 'Add bill' })
  await user.selectOptions(await within(dialog).findByLabelText(/supplier/i), String(SUPPLIER.id))
  await user.type(within(dialog).getByLabelText(/bill number/i), 'CN-1002')
  await user.selectOptions(within(dialog).getByLabelText(/category/i), 'office')
  await user.type(within(dialog).getByLabelText(/amount/i), '10')
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/bills')[0].body).toMatchObject({
    number: 'CN-1002',
    category: 'office',
    amount_cents: 1000,
  })
})
