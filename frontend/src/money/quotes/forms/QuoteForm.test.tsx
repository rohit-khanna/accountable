import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import { makeProduct } from '../../../test-utils'
import QuoteForm, { type DraftForm, newForm, toInput } from './QuoteForm'

const PRODUCTS = [
  makeProduct(),
  makeProduct({ id: 2, name: 'Webinar seat', description: null, price_cents: 4_950 }),
  makeProduct({ id: 3, name: 'Legacy license', archived: true }),
]

function Harness({ errors = {}, onForm }: { errors?: Record<string, string>; onForm?: (f: DraftForm) => void }) {
  const [form, setForm] = useState(newForm('2027-01-23'))
  return (
    <QuoteForm
      form={form}
      onChange={(changed) => {
        setForm(changed)
        onForm?.(changed)
      }}
      errors={errors}
      products={PRODUCTS}
    />
  )
}

test('adding a line and picking a product fills its name, description and price', async () => {
  const user = userEvent.setup()
  let last: DraftForm | undefined
  render(<Harness onForm={(f) => (last = f)} />)
  await user.click(screen.getByRole('button', { name: 'Add line' }))
  const line = within(screen.getByRole('listitem', { name: 'Line 1' }))
  expect(line.queryByRole('option', { name: 'Legacy license' })).not.toBeInTheDocument()
  await user.selectOptions(line.getByLabelText('Product'), 'Training day')
  expect(line.getByLabelText('Name')).toHaveValue('Training day')
  expect(line.getByLabelText('Description')).toHaveValue('One trainer on site')
  expect(line.getByLabelText('Unit price ($)')).toHaveValue('1850.00')

  await user.clear(line.getByLabelText('Unit price ($)'))
  await user.type(line.getByLabelText('Unit price ($)'), '1,999.5')
  await user.clear(line.getByLabelText('Qty'))
  await user.type(line.getByLabelText('Qty'), '3')
  expect(toInput(last as DraftForm).input.lines).toEqual([
    {
      id: null,
      product_id: 1,
      quantity: 3,
      name: 'Training day',
      description: 'One trainer on site',
      unit_price_cents: 199_950,
    },
  ])
})

test('a line can be removed', async () => {
  const user = userEvent.setup()
  render(<Harness />)
  await user.click(screen.getByRole('button', { name: 'Add line' }))
  await user.click(screen.getByRole('button', { name: 'Add line' }))
  await user.click(screen.getByRole('button', { name: 'Remove line 1' }))
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
})

test('errors show beside their field and their line', async () => {
  const user = userEvent.setup()
  const errors = {
    valid_until: "Enter a date on or after the quote's created date, Dec 24, 2026.",
    'lines.0.quantity': 'Enter a whole number from 1 to 100,000.',
  }
  render(<Harness errors={errors} />)
  await user.click(screen.getByRole('button', { name: 'Add line' }))
  expect(screen.getByLabelText(/Valid until/)).toHaveAccessibleDescription(errors.valid_until)
  const line = within(screen.getByRole('listitem', { name: 'Line 1' }))
  expect(line.getByLabelText('Qty')).toHaveAccessibleDescription(errors['lines.0.quantity'])
})

test('a line with no product or a bad price is caught before it is sent', () => {
  const form: DraftForm = {
    valid_until: '2027-01-23',
    note: ' ',
    lines: [{ key: 1, id: null, product_id: null, quantity: '1.5', name: 'X', description: '', price: 'abc' }],
  }
  const { input, errors } = toInput(form)
  expect(errors).toEqual({
    'lines.0.product_id': 'Pick a product from the list.',
    'lines.0.unit_price_cents': 'Enter a price in dollars and cents, such as 49.50.',
  })
  expect(input.note).toBeNull()
  expect(input.lines[0].quantity).toBe('1.5')
})
