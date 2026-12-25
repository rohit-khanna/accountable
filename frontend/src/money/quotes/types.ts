import type { SearchResult, Tracked } from '../../types'
import type { MoneyDocument } from '../types'

export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined'
/** What a quote shows: its status, or expired for a sent quote past its valid-until date. */
export type ShownStatus = QuoteStatus | 'expired'

export interface Quote extends Tracked {
  number: string
  deal_id: number
  deal_name: string
  deal_stage: string
  organization_id: number
  organization_name: string
  /** The organization's time zone, which the quote's dates are in. */
  time_zone: string
  status: QuoteStatus
  shown_status: ShownStatus
  created_on: string
  valid_until: string
  note: string | null
  subtotal_cents: number
  total_cents: number
  sent_at: string | null
  sent_by: string | null
  decided_at: string | null
  decided_by: string | null
  created_at: string
  changed_by: string
}

/** A line as the form sends it. A saved line keeps its id, so it keeps its product even if it was archived since. */
export interface QuoteLine {
  id?: number | null
  product_id: number
  quantity: number | string
  name: string
  description: string | null
  unit_price_cents: number
}

export interface QuoteDetail extends Quote {
  lines: (QuoteLine & { id: number; quantity: number })[]
  document: MoneyDocument
}

export interface StripCount {
  count: number
  subtotal_cents: number
}

export interface QuoteList {
  quotes: Quote[]
  totals: Record<ShownStatus, StripCount>
}

/** What a draft's form sends. */
export interface QuoteInput {
  valid_until: string
  note: string | null
  lines: QuoteLine[]
}

export interface DealChoice {
  id: number
  name: string
  stage: string
}

export interface CopyTargets {
  deal_open: boolean
  organization_name: string
  deals: DealChoice[]
}

/** A quote in the search box in the top bar. Its name is its number. */
export interface QuoteSearchResult extends SearchResult {
  shown_status: ShownStatus
  deal_name: string
  organization_name: string
}

/** A product the form can add, from the products area's route. */
export interface ProductChoice {
  id: number
  name: string
  description: string | null
  price_cents: number
  archived: boolean
}
