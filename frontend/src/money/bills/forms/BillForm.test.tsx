import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { ApiError } from '../../../api'
import { makeBill, SUPPLIER } from '../test-data'
import BillForm from './BillForm'

beforeEach(() => {
  // December 19 in US Pacific.
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-19T20:00:00Z') })
})
afterEach(() => vi.useRealTimers())

function setup(props: Partial<Parameters<typeof BillForm>[0]> = {}) {
  const save = vi.fn().mockResolvedValue({})
  render(<BillForm suppliers={[SUPPLIER]} save={save} onCancel={vi.fn()} {...props} />)
  return { save, user: userEvent.setup() }
}

const field = (name: RegExp) => screen.getByLabelText(name) as HTMLInputElement

test('the due date follows the bill date until it is changed', async () => {
  const { user } = setup({ supplierId: SUPPLIER.id })
  expect(field(/bill date/i).value).toBe('2026-12-19')
  expect(field(/due date/i).value).toBe('2027-01-18')
  await user.clear(field(/bill date/i))
  await user.type(field(/bill date/i), '2026-12-01')
  expect(field(/due date/i).value).toBe('2026-12-31')
  await user.clear(field(/due date/i))
  await user.type(field(/due date/i), '2027-01-05')
  await user.clear(field(/bill date/i))
  await user.type(field(/bill date/i), '2026-12-02')
  expect(field(/due date/i).value).toBe('2027-01-05')
})

test('saving sends the amounts in cents', async () => {
  const { save, user } = setup({ supplierId: SUPPLIER.id })
  await user.type(field(/bill number/i), ' CN-1001 ')
  await user.selectOptions(field(/category/i), 'software')
  await user.type(field(/amount/i), '$1,200.5')
  await user.clear(field(/tax/i))
  await user.type(field(/tax/i), '62.50')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(save).toHaveBeenCalledWith({
    organization_id: SUPPLIER.id,
    number: 'CN-1001',
    bill_date: '2026-12-19',
    due_date: '2027-01-18',
    amount_cents: 120050,
    tax_cents: 6250,
    category: 'software',
    notes: null,
  })
})

test('mistakes show beside their fields, all at once', async () => {
  const { save, user } = setup()
  await user.clear(field(/due date/i))
  await user.type(field(/due date/i), '2026-12-01')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(save).not.toHaveBeenCalled()
  for (const message of [
    'Pick a supplier from the list.',
    'Enter the bill number.',
    'Pick a category.',
    "The due date can't be before the bill date.",
    'Enter an amount in dollars and cents, such as 49.50.',
  ]) {
    expect(screen.getByText(message)).toBeInTheDocument()
  }
})

test("the backend's refusal shows beside its field", async () => {
  const refused = new ApiError(409, 'Cloudnine Software already has a bill numbered CN-1001.', 'number')
  const { user } = setup({ bill: makeBill(), save: vi.fn().mockRejectedValue(refused) })
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Cloudnine Software already has a bill numbered CN-1001.')).toBeInTheDocument()
})

test('an edit starts from the bill and keeps its due date', async () => {
  const { user } = setup({ bill: makeBill() })
  expect(field(/amount/i).value).toBe('800.00')
  expect(field(/tax/i).value).toBe('62.50')
  await user.clear(field(/bill date/i))
  await user.type(field(/bill date/i), '2026-11-29')
  expect(field(/due date/i).value).toBe('2026-12-30')
})

test("a new bill's date is today in the supplier's zone, until it is changed", async () => {
  // 20:00 UTC on December 19 is already December 20 in Tokyo.
  const tokyo = { id: 8, name: 'Tokyo Paper', time_zone: 'Asia/Tokyo' }
  const { user } = setup({ suppliers: [SUPPLIER, tokyo] })
  await user.selectOptions(field(/supplier/i), '8')
  expect(field(/bill date/i).value).toBe('2026-12-20')
  expect(field(/due date/i).value).toBe('2027-01-19')
  await user.clear(field(/bill date/i))
  await user.type(field(/bill date/i), '2026-12-01')
  await user.selectOptions(field(/supplier/i), String(SUPPLIER.id))
  expect(field(/bill date/i).value).toBe('2026-12-01')
})
