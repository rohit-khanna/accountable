import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import ActivityForm from './ActivityForm'

const target = { contact_id: 5, deal_id: null, time_zone: 'America/New_York' }

test('"when it happened" defaults to now, in the record\'s zone', () => {
  render(<ActivityForm target={target} save={vi.fn()} onCancel={vi.fn()} now={new Date('2026-12-10T15:30:00Z')} />)
  expect(screen.getByLabelText(/when it happened \(EST\)/i)).toHaveValue('2026-12-10T10:30')
})

test('Done shows only with a follow-up date', async () => {
  const user = userEvent.setup()
  render(<ActivityForm target={target} save={vi.fn()} onCancel={vi.fn()} />)
  expect(screen.queryByLabelText('Done')).toBeNull()
  await user.type(screen.getByLabelText('Follow-up date'), '2026-12-20')
  expect(screen.getByLabelText('Done')).toBeInTheDocument()
})

test('saves with the related record and the form values', async () => {
  const user = userEvent.setup()
  const save = vi.fn().mockResolvedValue({})
  render(<ActivityForm target={target} save={save} onCancel={vi.fn()} now={new Date('2026-12-10T15:30:00Z')} />)
  await user.selectOptions(screen.getByLabelText(/type/i), 'call')
  await user.type(screen.getByLabelText(/description/i), 'Called about the quote')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(save).toHaveBeenCalledWith({
    kind: 'call',
    contact_id: 5,
    deal_id: null,
    description: 'Called about the quote',
    happened_at: '2026-12-10T10:30',
    follow_up_date: null,
    done: false,
  })
})

test('description is required', async () => {
  const user = userEvent.setup()
  const save = vi.fn()
  render(<ActivityForm target={target} save={save} onCancel={vi.fn()} />)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Enter a description.')).toBeInTheDocument()
  expect(save).not.toHaveBeenCalled()
})
