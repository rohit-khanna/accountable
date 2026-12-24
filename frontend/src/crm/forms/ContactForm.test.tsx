import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { ApiError } from '../../api'
import type { Contact } from '../types'
import ContactForm from './ContactForm'

const contact: Contact = {
  id: 1,
  name: 'Jane Doe',
  email: 'jane@acme.com',
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: 'qualified',
  time_zone: 'America/New_York',
  created_at: '',
  added_by: 'jane.doe@acme.com',
  version: 1,
}

const options = () =>
  within(screen.getByLabelText(/status/i))
    .getAllByRole('option')
    .map((o) => o.textContent)

test('editing offers only the current and later statuses', () => {
  render(<ContactForm contact={contact} organizations={[]} save={vi.fn()} onCancel={vi.fn()} />)
  expect(options()).toEqual(['Qualified', 'Customer'])
})

test('a new contact can start at any status', () => {
  render(<ContactForm organizations={[]} save={vi.fn()} onCancel={vi.fn()} />)
  expect(options()).toEqual(['Lead', 'Qualified', 'Customer'])
})

test('name is required and marked', async () => {
  const user = userEvent.setup()
  const save = vi.fn()
  render(<ContactForm organizations={[]} save={save} onCancel={vi.fn()} />)
  expect(screen.getByLabelText(/name.*required/i)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Enter a name.')).toBeInTheDocument()
  expect(screen.getByLabelText(/name/i)).toHaveAttribute('aria-invalid', 'true')
  expect(save).not.toHaveBeenCalled()
})

test('invalid email shows a message beside the field', async () => {
  const user = userEvent.setup()
  const save = vi.fn()
  render(<ContactForm organizations={[]} save={save} onCancel={vi.fn()} />)
  await user.type(screen.getByLabelText(/name/i), 'Jane')
  await user.type(screen.getByLabelText(/email/i), 'jane@acme')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Enter a valid email address, such as jane@example.com.')).toBeInTheDocument()
  expect(save).not.toHaveBeenCalled()
})

test('a duplicate refused by the server shows beside the field', async () => {
  const user = userEvent.setup()
  const save = vi
    .fn()
    .mockRejectedValue(new ApiError(409, 'A contact with the email jane@acme.com already exists.', 'email'))
  render(<ContactForm organizations={[]} save={save} onCancel={vi.fn()} />)
  await user.type(screen.getByLabelText(/name/i), 'Jane')
  await user.type(screen.getByLabelText(/email/i), 'jane@acme.com')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('A contact with the email jane@acme.com already exists.')).toBeInTheDocument()
})
