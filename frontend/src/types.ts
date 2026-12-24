/** Who added a record, and a version that goes up with each change, so an edit can tell if it is out of date. */
export interface Tracked {
  id: number
  added_by: string
  version: number
}

export interface Zone {
  name: string
  label: string
}

/** One result in the search box in the top bar. Each area adds the fields its group shows. */
export interface SearchResult {
  id: number
  name: string
  [field: string]: unknown
}

/** A group of results, with how many there are in all. */
export interface SearchResultGroup {
  total: number
  results: SearchResult[]
}

/** The reply from /api/search: one group for each kind of record. */
export type SearchResults = Record<string, SearchResultGroup>
