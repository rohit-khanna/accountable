import type { Tracked } from '../types'

/** What the page edits: everything but who changed it and when. */
export interface CompanySettingsInput {
  name: string
  address: string | null
  email: string | null
  phone: string | null
  tax_label: string | null
  /** Thousandths of a percent, so 8.875% is 8875. */
  tax_rate_thousandths: number
  payment_terms_days: number
  quote_prefix: string
  invoice_prefix: string
}

/** The team's one set of company settings, as the API sends it. */
export interface CompanySettings extends Tracked, CompanySettingsInput {
  created_at: string
  changed_at: string
  changed_by: string
}
