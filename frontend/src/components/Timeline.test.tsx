import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import type { Entry } from '../types'
import Timeline from './Timeline'

const base: Entry = {
  id: 1,
  kind: 'call',
  description: 'Called about the budget',
  happened_at: '2026-12-09T15:00:00Z',
  follow_up_date: null,
  done: false,
  follow_up_state: null,
  editable: true,
  contact_id: 5,
  contact_name: 'Jane Doe',
  deal_id: null,
  deal_name: null,
  time_zone: 'America/New_York',
  added_by: 'jane.doe@acme.com',
  version: 1,
}

function show(entries: Entry[], current = { contact_id: 5 }) {
  render(
    <MemoryRouter>
      <Timeline entries={entries} current={current} onEdit={vi.fn()} onDelete={vi.fn()} onToggleDone={vi.fn()} />
    </MemoryRouter>,
  )
}

test('app entries have no Edit or Delete', () => {
  show([
    base,
    {
      ...base,
      id: 2,
      kind: 'system',
      description: 'Became a customer when Acme renewal was won',
      editable: false,
    },
  ])
  const items = screen.getAllByRole('listitem')
  expect(within(items[0]).getByRole('button', { name: /edit/i })).toBeInTheDocument()
  expect(within(items[0]).getByRole('button', { name: /delete/i })).toBeInTheDocument()
  expect(within(items[1]).queryByRole('button')).toBeNull()
  expect(within(items[1]).getByRole('img', { name: 'App entry' })).toBeInTheDocument()
})

test('entries show a type icon, the time with zone, and overdue follow-ups show the chip', () => {
  show([{ ...base, follow_up_date: '2026-12-01', follow_up_state: 'overdue' }])
  expect(screen.getByRole('img', { name: 'Call' })).toBeInTheDocument()
  expect(screen.getByText('Dec 9, 2026, 10:00 AM EST')).toBeInTheDocument()
  expect(screen.getByText('Follow-up Dec 1, 2026 EST')).toBeInTheDocument()
  expect(screen.getByText('Overdue')).toBeInTheDocument()
  expect(screen.getByRole('checkbox', { name: 'Done' })).not.toBeChecked()
})

test('a follow-up that is not overdue has no chip', () => {
  show([{ ...base, follow_up_date: '2026-12-12', follow_up_state: 'upcoming' }])
  expect(screen.queryByText('Overdue')).toBeNull()
})

test("the source record is shown on another record's timeline", () => {
  show([{ ...base, contact_id: null, contact_name: null, deal_id: 9, deal_name: 'Acme renewal' }])
  expect(screen.getByRole('link', { name: 'Acme renewal' })).toHaveAttribute('href', '/deals/9')
})

test('the record itself is not repeated on its own timeline', () => {
  show([base])
  expect(screen.queryByRole('link', { name: 'Jane Doe' })).toBeNull()
})

test('every entry says who added it, app entries too', () => {
  show([base, { ...base, id: 2, kind: 'system', editable: false, added_by: 'omar@acme.com' }])
  const items = screen.getAllByRole('listitem')
  expect(items[0]).toHaveTextContent('Added by jane.doe@acme.com')
  expect(items[1]).toHaveTextContent('Added by omar@acme.com')
})
