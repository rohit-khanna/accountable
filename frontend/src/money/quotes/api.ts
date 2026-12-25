import { ApiError, edit, get, request } from '../../api'
import { accessToken } from '../../lib/session'
import type { MoneyDocument } from '../types'
import type { CopyTargets, ProductChoice, QuoteDetail, QuoteInput, QuoteLine, QuoteList } from './types'

export type StatusAction = 'send' | 'accept' | 'decline'

/** What the live preview sends: a saved draft's id, or the deal a new quote is for. */
export interface PreviewInput {
  quote_id?: number
  deal_id?: number
  valid_until: string | null
  note: string | null
  lines: QuoteLine[]
}

export const api = {
  quotes: (filter = '') => get<QuoteList>(`/quotes${filter}`),
  quote: (id: number) => get<QuoteDetail>(`/quotes/${id}`),
  createQuote: (dealId: number, body: QuoteInput) =>
    request<QuoteDetail>('POST', '/quotes', { ...body, deal_id: dealId }),
  updateQuote: (id: number, body: QuoteInput, version: number | null) =>
    edit<QuoteDetail>(`/quotes/${id}`, body, version),
  preview: (body: PreviewInput) => request<MoneyDocument>('POST', '/quotes/preview', body),
  changeStatus: (id: number, action: StatusAction, version: number) =>
    request<QuoteDetail>('POST', `/quotes/${id}/${action}`, { version }),
  copyTargets: (id: number) => get<CopyTargets>(`/quotes/${id}/copy-targets`),
  copy: (id: number, dealId: number | null = null) =>
    request<QuoteDetail>('POST', `/quotes/${id}/copy`, { deal_id: dealId }),
  /** The products area's list, through its route. */
  products: () => get<ProductChoice[]>('/products'),
}

/** Downloads the PDF. It needs the sign-in token, so it is fetched and saved through a link, not linked to. */
export async function downloadPdf(id: number, number: string): Promise<void> {
  const response = await fetch(`/api/quotes/${id}/pdf`, {
    headers: { Authorization: `Bearer ${await accessToken()}` },
  })
  if (!response.ok) throw new ApiError(response.status, 'Could not download the PDF. Try again.', null)
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = `${number}.pdf`
  link.click()
  URL.revokeObjectURL(url)
}
