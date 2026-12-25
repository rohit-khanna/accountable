import { EXAMPLE_ACCENT } from '../lib/contrast'
import type { MoneyDocument } from '../types'
import type { Invoice, InvoiceDashboard, InvoiceDetail } from './types'

const ZONE = 'America/New_York'

export function makeDocument(fields: Partial<MoneyDocument> = {}): MoneyDocument {
  return {
    kind: 'INVOICE',
    number: 'INV-0042',
    dates: [
      { label: 'Issued', value: 'Dec 1, 2026' },
      { label: 'Due', value: 'Dec 31, 2026' },
    ],
    company: { name: 'Lumen Works Software Inc.', address: null, email: null, phone: null },
    customer: { name: 'Acme', detail: 'Acme renewal' },
    lines: [{ name: 'Training day', description: null, quantity: 2, unit_price_cents: 300, amount_cents: 600 }],
    totals: { subtotal_cents: 600, tax_text: 'Sales tax (5%)', tax_cents: 30, total_cents: 630 },
    mark: null,
    paid: { paid_cents: 0, owed_cents: 630 },
    style: { design: 'classic', accent: EXAMPLE_ACCENT, logo: null },
    footer: null,
    ...fields,
  }
}

export function makeInvoice(fields: Partial<Invoice> = {}): Invoice {
  return {
    id: 7,
    deal_id: 10,
    organization_id: 1,
    deal_name: 'Acme renewal',
    organization_name: 'Acme',
    time_zone: ZONE,
    status: 'issued',
    display_status: 'issued',
    number: 'INV-0042',
    note: null,
    issue_date: '2026-12-01',
    due_date: '2026-12-31',
    subtotal_cents: 600,
    total_cents: 630,
    paid_cents: 0,
    owed_cents: 630,
    created_at: '2026-12-01T15:00:00Z',
    added_by: 'sam.taylor@acme.com',
    changed_by: 'sam.taylor@acme.com',
    version: 2,
    ...fields,
  }
}

export function makeInvoiceDetail(fields: Partial<InvoiceDetail> = {}): InvoiceDetail {
  return {
    ...makeInvoice(fields),
    lines: [{ id: 1, product_id: 1, name: 'Training day', description: null, quantity: 2, unit_price_cents: 300 }],
    payments: [],
    document: makeDocument(),
    deal_value: 12000,
    other_invoiced_cents: 0,
    payment_terms_days: 30,
    due_if_issued_today: '2027-01-09',
    ...fields,
  }
}

export function makeDraft(fields: Partial<InvoiceDetail> = {}): InvoiceDetail {
  return makeInvoiceDetail({
    status: 'draft',
    display_status: 'draft',
    number: null,
    issue_date: null,
    due_date: null,
    paid_cents: null,
    owed_cents: null,
    document: makeDocument({
      number: null,
      paid: null,
      dates: [
        { label: 'Issued', value: 'On issue' },
        { label: 'Due', value: '30 days after' },
      ],
    }),
    ...fields,
  })
}

export function makeInvoiceDashboard(fields: Partial<InvoiceDashboard> = {}): InvoiceDashboard {
  return {
    owed_cents: 1_000_000,
    overdue_cents: 918_000,
    overdue_count: 4,
    groups: [
      { key: 'not_due', cents: 82_000 },
      { key: 'days_1_30', cents: 300_000 },
      { key: 'days_31_60', cents: 200_000 },
      { key: 'days_61_90', cents: 118_000 },
      { key: 'over_90', cents: 300_000 },
    ],
    payments: Array.from({ length: 12 }, (_, i) => ({
      month: `2026-${String(i + 1).padStart(2, '0')}`,
      cents: (i + 1) * 100_000,
    })),
    ...fields,
  }
}

export const PRODUCTS = [
  { id: 1, name: 'Training day', description: null, price_cents: 300, archived: false },
  { id: 2, name: 'Setup', description: 'Half a day', price_cents: 250, archived: false },
  { id: 3, name: 'Old license', description: null, price_cents: 100, archived: true },
]
