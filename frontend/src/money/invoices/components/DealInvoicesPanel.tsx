import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { DealPanelProps } from '../../../components/Panels'
import { formatPrice } from '../../../lib/cents'
import { money } from '../../../lib/format'
import { useRefresh } from '../../../lib/save'
import { useReadOnly } from '../../../lib/session'
import { invoicesApi } from '../api'
import InvoicesTable from './InvoicesTable'

const CENTS_PER_DOLLAR = 100

/** A won deal's invoices, with how much of its value is invoiced, and "New invoice" while some is left. */
export default function DealInvoicesPanel({ deal }: DealPanelProps) {
  const won = deal.stage === 'won'
  const { data } = useQuery({
    queryKey: ['invoices', 'deal', deal.id],
    queryFn: () => invoicesApi.forDeal(deal.id),
    enabled: won,
  })
  const navigate = useNavigate()
  const refresh = useRefresh()
  const [error, setError] = useState<string | null>(null)
  const readOnly = useReadOnly()
  if (!won || !data) return null
  const left = deal.value * CENTS_PER_DOLLAR - data.invoiced_cents

  async function create() {
    setError(null)
    try {
      const draft = await invoicesApi.create(deal.id)
      await refresh()
      navigate(`/invoices/${draft.id}`)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section className="panel" aria-labelledby="deal-invoices-h">
      <div className="ph">
        <h2 id="deal-invoices-h">Invoices</h2>
        {left > 0 && !readOnly && (
          <button type="button" className="btn small primary" onClick={create}>
            New invoice
          </button>
        )}
      </div>
      <p className="sub" data-testid="deal-invoiced">
        Invoiced <span className="mono">{formatPrice(data.invoiced_cents)}</span> of{' '}
        <span className="mono">{money(deal.value)}</span> · <span className="mono">{formatPrice(left)}</span> left
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {data.invoices.length > 0 && <InvoicesTable invoices={data.invoices} />}
    </section>
  )
}
