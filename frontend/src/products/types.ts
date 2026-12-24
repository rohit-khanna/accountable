import type { SearchResult, Tracked } from '../types'

export interface Product extends Tracked {
  name: string
  description: string | null
  /** Whole cents, so $49.50 is 4950. */
  price_cents: number
  archived: boolean
  created_at: string
  changed_by: string
}

export interface ProductInput {
  name: string
  description: string | null
  price_cents: number
}

/** A product in the search box in the top bar. */
export interface ProductSearchResult extends SearchResult {
  price_cents: number
  archived: boolean
}
