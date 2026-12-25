import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { setTestSession } from '../test-session'
import { RecordHeader } from './RecordPage'

function header() {
  render(<RecordHeader crumb="Organizations" title="Acme Corp" fetching={false} onEdit={vi.fn()} onDelete={vi.fn()} />)
}

test('the header has Edit and Delete', () => {
  header()
  expect(screen.getByRole('button', { name: 'Edit Acme Corp' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Delete Acme Corp' })).toBeInTheDocument()
})

test('a read-only person gets no Edit or Delete', () => {
  setTestSession('viewer@acme.com', { role: 'readonly' })
  header()
  expect(screen.getByRole('heading', { name: 'Acme Corp' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Edit Acme Corp' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete Acme Corp' })).not.toBeInTheDocument()
})
