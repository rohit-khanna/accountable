import { screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, renderApp } from '../../../test-utils'
import { makeBill } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

test('shows the details, with Edit and Mark paid for an unpaid bill', async () => {
  fakeApi({ 'GET /bills/3': makeBill() })
  renderApp('/bills/3')
  expect(await screen.findByRole('heading', { name: /Cloudnine Software CN-1001/, level: 1 })).toBeInTheDocument()
  expect(screen.getByText('Unpaid')).toHaveClass('chip')
  expect(screen.getByText('Amount').nextSibling).toHaveTextContent('$800.00')
  expect(screen.getByText('Tax').nextSibling).toHaveTextContent('$62.50')
  expect(screen.getByText('Total').nextSibling).toHaveTextContent('$862.50')
  expect(screen.getByText('Due date').nextSibling).toHaveTextContent('Dec 30, 2026 PST')
  expect(screen.queryByText('Paid date')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Edit CN-1001' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Mark CN-1001 paid' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument()
})

test('a paid bill shows its paid date and only Mark unpaid', async () => {
  fakeApi({ 'GET /bills/3': makeBill({ status: 'paid', paid_date: '2026-12-15' }) })
  renderApp('/bills/3')
  expect(await screen.findByText('Paid date')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Mark CN-1001 unpaid' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Edit CN-1001' })).not.toBeInTheDocument()
})

test('a missing bill says it does not exist', async () => {
  fakeApi({})
  renderApp('/bills/99')
  expect(await screen.findByText("This bill doesn't exist")).toBeInTheDocument()
})
