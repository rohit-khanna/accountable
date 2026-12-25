import { download, edit, get, request } from '../api'
import type { DocumentStyleSettings, MoneyDocument, Totals } from './types'

export interface DocumentStyleInput {
  design: DocumentStyleSettings['design']
  accent: string
  /** Left out keeps the logo, null takes it off, and base64 text replaces it. */
  logo?: string | null
}

export const moneyApi = {
  /** The totals for a live preview. With no rate, the rate in Settings is used. */
  totals: (lines: { quantity: number; unit_price_cents: number }[], taxRateThousandths?: number) =>
    request<Totals>('POST', '/money/totals', { lines, tax_rate_thousandths: taxRateThousandths ?? null }),
  documentStyle: () => get<DocumentStyleSettings>('/money/document-style'),
  updateDocumentStyle: (body: DocumentStyleInput, version: number | null) =>
    edit<DocumentStyleSettings>('/money/document-style', body, version),
  sampleDocument: () => get<MoneyDocument>('/money/document-style/sample'),
  logo: () => download('/money/document-style/logo'),
}
