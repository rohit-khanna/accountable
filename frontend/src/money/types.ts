/** One line of a quote or invoice, as the document shows it. */
export interface DocumentLine {
  name: string
  description: string | null
  quantity: number
  unit_price_cents: number
  amount_cents: number
}

/** A quote or invoice, described once for both its preview and its PDF, so they show the same text and totals.
 * The backend builds it, and works out every amount in it. */
export interface MoneyDocument {
  /** The title, such as QUOTE or INVOICE. */
  kind: string
  /** Null for a draft invoice, which has no number yet. */
  number: string | null
  /** Dates already written out, such as { label: 'Valid until', value: 'Jan 23, 2027' }. */
  dates: { label: string; value: string }[]
  company: { name: string; address: string | null; email: string | null; phone: string | null }
  customer: { name: string; detail: string | null }
  lines: DocumentLine[]
  totals: {
    subtotal_cents: number
    /** Such as "Sales tax (6.25%)", or null when the tax is 0 with no label. */
    tax_text: string | null
    tax_cents: number
    total_cents: number
  }
  /** A stamp such as EXPIRED, PAID or VOID. */
  mark: string | null
  paid: { paid_cents: number; owed_cents: number } | null
  style: DocumentStyle
  /** A note at the foot, such as "Prices in US dollars." */
  footer: string | null
}

export type Design = 'classic' | 'bold' | 'minimal'

/** How quotes and invoices look. `logo` is a token that changes with each new logo, or null with none. */
export interface DocumentStyle {
  design: Design
  accent: string
  logo: string | null
}

/** The Documents panel's settings, as the backend sends them. */
export interface DocumentStyleSettings extends DocumentStyle {
  id: number
  has_logo: boolean
  version: number
  changed_at: string
  changed_by: string
  added_by: string
}

/** The reply from /api/money/totals. */
export interface Totals {
  amounts: number[]
  subtotal_cents: number
  tax_cents: number
  total_cents: number
}
