import { request } from '../api'
import type { Totals } from './types'

export const moneyApi = {
  /** The totals for a live preview. With no rate, the rate in Settings is used. */
  totals: (lines: { quantity: number; unit_price_cents: number }[], taxRateThousandths?: number) =>
    request<Totals>('POST', '/money/totals', { lines, tax_rate_thousandths: taxRateThousandths ?? null }),
}
