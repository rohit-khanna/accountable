import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { DealPanelProps, OrganizationPanelProps } from '../../../components/Panels'
import { formatPrice } from '../../../lib/cents'
import { useNarrow } from '../../../lib/narrow'
import { useReadOnly } from '../../../lib/session'
import { MoneyStatusChip } from '../../components/Chips'
import { api } from '../api'
import { plainDate } from '../dates'
import type { Quote } from '../types'

const CLOSED_STAGES = ['won', 'lost']

/** A panel of quotes, newest first: a table, or a list below 1280 px. The deal column is shown on an
 * organization's page, where the quotes come from all its deals. */
function QuotePanel({ filter, showDeal, button }: { filter: string; showDeal: boolean; button?: ReactNode }) {
  const narrow = useNarrow()
  const { data } = useQuery({ queryKey: ['quotes', filter], queryFn: () => api.quotes(filter) })
  const quotes = data?.quotes ?? []
  const number = (q: Quote) => (
    <Link className="rec mono" to={`/quotes/${q.id}`}>
      {q.number}
    </Link>
  )

  let body: ReactNode = <p className="fu-none">No quotes yet.</p>
  if (!data) body = <p className="loading">Loading...</p>
  else if (quotes.length > 0 && narrow)
    body = (
      <ul className="list" aria-label="Quotes">
        {quotes.map((q) => (
          <li key={q.id}>
            <span>
              {number(q)} {showDeal && <span className="muted">{q.deal_name}</span>}{' '}
              <span className="muted">until {plainDate(q.valid_until)}</span>
            </span>
            <span className="meta-r">
              <span className="mono">{formatPrice(q.total_cents)}</span>
              <MoneyStatusChip status={q.shown_status} />
            </span>
          </li>
        ))}
      </ul>
    )
  else if (quotes.length > 0)
    body = (
      <table className="data">
        <thead>
          <tr>
            <th>Number</th>
            {showDeal && <th>Deal</th>}
            <th>Status</th>
            <th>Valid until</th>
            <th className="num">Total</th>
          </tr>
        </thead>
        <tbody>
          {quotes.map((q) => (
            <tr key={q.id}>
              <td>{number(q)}</td>
              {showDeal && (
                <td>
                  <Link className="rec" to={`/deals/${q.deal_id}`}>
                    {q.deal_name}
                  </Link>
                </td>
              )}
              <td>
                <MoneyStatusChip status={q.shown_status} />
              </td>
              <td>{plainDate(q.valid_until)}</td>
              <td className="num mono">{formatPrice(q.total_cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )

  return (
    <section className="panel" aria-label="Quotes">
      <div className="ph">
        <h2>Quotes</h2>
        {button}
      </div>
      {body}
    </section>
  )
}

/** On a deal's page, with "New quote" while the deal is open, except for a read-only person. */
export function DealQuotes({ deal }: DealPanelProps) {
  const readOnly = useReadOnly()
  const button =
    readOnly || CLOSED_STAGES.includes(deal.stage) ? undefined : (
      <Link className="btn small" to={`/deals/${deal.id}/quotes/new`}>
        New quote
      </Link>
    )
  return <QuotePanel filter={`?deal_id=${deal.id}`} showDeal={false} button={button} />
}

/** On an organization's page: the quotes on all its deals. */
export function OrganizationQuotes({ organization }: OrganizationPanelProps) {
  return <QuotePanel filter={`?organization_id=${organization.id}`} showDeal />
}
