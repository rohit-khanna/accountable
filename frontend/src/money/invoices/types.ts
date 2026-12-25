import type { SearchResult } from '../../types'
import type { MoneyDocument } from '../types'

export type InvoiceStatus = 'draft' | 'issued' | 'paid' | 'void'
/** What an invoice shows: its stored status, or part paid or overdue for an issued one. */
export type InvoiceDisplayStatus = InvoiceStatus | 'part_paid' | 'overdue'

export interface Invoice {
  id: number
  deal_id: number
  organization_id: number
  deal_name: string
  organization_name: string
  time_zone: string
  status: InvoiceStatus
  display_status: InvoiceDisplayStatus
  /** Null for a draft, which has no number yet. */
  number: string | null
  note: string | null
  issue_date: string | null
  due_date: string | null
  subtotal_cents: number
  total_cents: number
  /** Null for a draft or void invoice, which has no balance. */
  paid_cents: number | null
  owed_cents: number | null
  created_at: string
  added_by: string
  changed_by: string
  version: number
}

export interface InvoiceLine {
  id?: number
  product_id: number
  name: string
  description: string | null
  quantity: number
  unit_price_cents: number
}

export type PaymentMethod = 'bank_transfer' | 'card' | 'check' | 'cash' | 'other'

export interface Payment {
  id: number
  paid_on: string
  amount_cents: number
  method: PaymentMethod
  method_label: string
  reference: string | null
  added_by: string
  created_at: string
}

export interface InvoiceDetail extends Invoice {
  lines: InvoiceLine[]
  payments: Payment[]
  document: MoneyDocument
  /** The deal's value, in whole dollars, and the subtotals of its other invoices that aren't void. */
  deal_value: number
  other_invoiced_cents: number
  payment_terms_days: number
  /** The due date if the draft were issued today, such as "2027-01-23". */
  due_if_issued_today: string
}

export interface InvoiceList {
  invoices: Invoice[]
  owed_cents: number
  overdue_cents: number
  /** The subtotals of the invoices that aren't void, for a deal's panel. */
  invoiced_cents: number
}

/** What the draft's form sends. No totals: the backend works them out. */
export interface InvoiceForm {
  lines: Omit<InvoiceLine, 'id'>[]
  note: string | null
}

export interface PaymentInput {
  paid_on: string
  amount_cents: number
  method: PaymentMethod
  reference: string | null
}

export interface InvoiceDashboard {
  owed_cents: number
  overdue_cents: number
  overdue_count: number
  groups: { key: 'not_due' | 'days_1_30' | 'days_31_60' | 'days_61_90' | 'over_90'; cents: number }[]
  payments: { month: string; cents: number }[]
}

/** An active product, for the line picker. */
export interface PickProduct {
  id: number
  name: string
  description: string | null
  price_cents: number
  archived: boolean
}

/** An invoice in the search box. Its name is its number. */
export interface InvoiceSearchResult extends SearchResult {
  number: string
  organization_name: string
  status: InvoiceDisplayStatus
}
