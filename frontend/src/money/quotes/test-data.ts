import { EXAMPLE_ACCENT } from '../lib/contrast'
import type { MoneyDocument } from '../types'
import type { Quote, QuoteDetail, QuoteList } from './types'

export const DOCUMENT: MoneyDocument = {
  kind: 'QUOTE',
  number: 'QT-0004',
  dates: [
    { label: 'Date', value: 'Dec 24, 2026' },
    { label: 'Valid until', value: 'Jan 23, 2027' },
  ],
  company: { name: 'Lumen Works', address: null, email: null, phone: null },
  customer: { name: 'Acme Corp', detail: 'Wile Coyote · wile@acme.example' },
  lines: [{ name: 'Training day', description: null, quantity: 2, unit_price_cents: 185_000, amount_cents: 370_000 }],
  totals: { subtotal_cents: 370_000, tax_text: 'Sales tax (6.25%)', tax_cents: 23_125, total_cents: 393_125 },
  mark: 'DRAFT',
  paid: null,
  style: { design: 'classic', accent: EXAMPLE_ACCENT, logo: null },
  footer: null,
}

export function makeQuote(fields: Partial<Quote> = {}): Quote {
  return {
    id: 4,
    number: 'QT-0004',
    deal_id: 10,
    deal_name: 'Acme renewal',
    deal_stage: 'negotiation',
    organization_id: 1,
    organization_name: 'Acme Corp',
    time_zone: 'America/New_York',
    status: 'draft',
    shown_status: 'draft',
    created_on: '2026-12-24',
    valid_until: '2027-01-23',
    note: null,
    subtotal_cents: 1_239_901,
    total_cents: 1_317_395,
    sent_at: null,
    sent_by: null,
    decided_at: null,
    decided_by: null,
    created_at: '2026-12-24T15:00:00Z',
    added_by: 'jane.doe@acme.com',
    changed_by: 'jane.doe@acme.com',
    version: 2,
    ...fields,
  }
}

export function makeQuoteDetail(fields: Partial<QuoteDetail> = {}): QuoteDetail {
  return {
    ...makeQuote(fields),
    lines: [
      {
        id: 31,
        product_id: 1,
        quantity: 2,
        name: 'Training day',
        description: null,
        unit_price_cents: 185_000,
      },
    ],
    document: DOCUMENT,
    ...fields,
  }
}

export function makeQuoteList(quotes: Quote[]): QuoteList {
  const none = { count: 0, subtotal_cents: 0 }
  return {
    quotes,
    totals: {
      draft: { count: 3, subtotal_cents: 1_824_000 },
      sent: { count: 1, subtotal_cents: 4_290_000 },
      expired: none,
      accepted: none,
      declined: none,
    },
  }
}
