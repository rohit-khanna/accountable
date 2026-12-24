import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { MoneyDocument } from '../types'
import DocumentPreview from './DocumentPreview'

const SAMPLE: MoneyDocument = {
  kind: 'QUOTE',
  number: 'QT-0042',
  dates: [
    { label: 'Date', value: 'Dec 24, 2026' },
    { label: 'Valid until', value: 'Jan 23, 2027' },
  ],
  company: { name: 'Lumen Works Software Inc.', address: '200 Atlantic Ave\nBoston, MA', email: null, phone: null },
  customer: { name: 'Acme Corp', detail: 'Acme renewal' },
  lines: [
    { name: 'Analytics license', description: null, quantity: 2, unit_price_cents: 300, amount_cents: 600 },
    { name: 'Setup', description: '<b>bold</b>', quantity: 1, unit_price_cents: 250, amount_cents: 250 },
    { name: 'Training hour', description: null, quantity: 1, unit_price_cents: 160, amount_cents: 160 },
  ],
  totals: { subtotal_cents: 1010, tax_text: 'Sales tax (5%)', tax_cents: 51, total_cents: 1061 },
  mark: 'EXPIRED',
  paid: null,
  style: { design: 'brand', accent: null, logo: null },
  footer: 'Prices in US dollars.',
}

test('draws the lines, totals and mark it is given', () => {
  render(<DocumentPreview document={SAMPLE} />)
  const doc = within(screen.getByRole('article', { name: 'QUOTE QT-0042' }))
  expect(doc.getByText('Lumen Works Software Inc.')).toBeInTheDocument()
  expect(doc.getByText('Valid until').nextSibling).toHaveTextContent('Jan 23, 2027')
  expect(doc.getAllByRole('row')).toHaveLength(4)
  expect(doc.getByText('Subtotal').nextSibling).toHaveTextContent('$10.10')
  expect(doc.getByText('Sales tax (5%)').nextSibling).toHaveTextContent('$0.51')
  expect(doc.getByText('Total').nextSibling).toHaveTextContent('$10.61')
  expect(doc.getByText('EXPIRED')).toBeInTheDocument()
  expect(doc.queryByText('Still owed')).not.toBeInTheDocument()
})

test('shows typed markup as text', () => {
  render(<DocumentPreview document={SAMPLE} />)
  expect(screen.getByText('<b>bold</b>')).toBeInTheDocument()
})

test('shows what is paid and still owed when it is given', () => {
  render(<DocumentPreview document={{ ...SAMPLE, mark: null, paid: { paid_cents: 500, owed_cents: 561 } }} />)
  expect(screen.getByText('Still owed').nextSibling).toHaveTextContent('$5.61')
})
