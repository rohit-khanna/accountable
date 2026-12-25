import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render as draw, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { expect, test } from 'vitest'
import type { MoneyDocument } from '../types'
import DocumentPreview from './DocumentPreview'

// The preview loads the saved logo itself, so it needs a query client.
const render = (ui: ReactNode) => {
  const client = new QueryClient()
  const view = draw(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
  return {
    rerender: (next: ReactNode) => view.rerender(<QueryClientProvider client={client}>{next}</QueryClientProvider>),
  }
}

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
  style: { design: 'classic', accent: '#0D6E8F', logo: null },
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

test('shows the paid bar with what is paid and still owed when it is given', () => {
  render(<DocumentPreview document={{ ...SAMPLE, mark: null, paid: { paid_cents: 500, owed_cents: 561 } }} />)
  expect(screen.getByRole('progressbar', { name: 'Paid' })).toHaveAttribute('aria-valuenow', '47')
  expect(screen.getByText('Still owed')).toHaveTextContent('Still owed $5.61')
  expect(screen.getByText('Paid', { selector: 'span' })).toHaveTextContent('Paid $5.00')
})

test.each(['classic', 'bold', 'minimal'] as const)('draws the %s design in the accent color', (design) => {
  render(<DocumentPreview document={{ ...SAMPLE, style: { ...SAMPLE.style, design } }} />)
  const doc = screen.getByRole('article')
  expect(doc).toHaveClass(`doc-${design}`)
  expect(doc.style.getPropertyValue('--doc-accent')).toBe('#0D6E8F')
})

test('the marks have their own colors', () => {
  const { rerender } = render(<DocumentPreview document={{ ...SAMPLE, mark: 'PAID' }} />)
  expect(screen.getByText('PAID')).toHaveClass('doc-mark good')
  rerender(<DocumentPreview document={{ ...SAMPLE, mark: 'PART PAID' }} />)
  expect(screen.getByText('PART PAID')).toHaveClass('doc-mark grey')
  rerender(<DocumentPreview document={{ ...SAMPLE, mark: 'VOID' }} />)
  expect(screen.getByText('VOID')).toHaveClass('doc-mark')
})

test('shows a logo it is given', () => {
  render(<DocumentPreview document={SAMPLE} logoUrl="blob:logo" />)
  expect(screen.getByRole('img', { name: 'Lumen Works Software Inc. logo' })).toHaveAttribute('src', 'blob:logo')
})
