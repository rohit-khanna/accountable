import { Link } from 'react-router'
import { formatPrice } from '../../../lib/cents'
import { MoneyStatusChip } from '../../components/Chips'
import type { Invoice } from '../types'

/** A small table of invoices, for a deal's or an organization's panel. */
export default function InvoicesTable({ invoices, showDeal }: { invoices: Invoice[]; showDeal?: boolean }) {
  return (
    <table className="data compact" aria-label="Invoices">
      <thead>
        <tr>
          <th>Number</th>
          {showDeal && <th>Deal</th>}
          <th>Status</th>
          <th className="num">Total</th>
          <th className="num">Still owed</th>
        </tr>
      </thead>
      <tbody>
        {invoices.map((invoice) => (
          <tr key={invoice.id}>
            <td>
              <Link className={`rec${invoice.number ? ' mono' : ''}`} to={`/invoices/${invoice.id}`}>
                {invoice.number ?? 'Draft'}
              </Link>
            </td>
            {showDeal && (
              <td>
                <Link className="rec" to={`/deals/${invoice.deal_id}`}>
                  {invoice.deal_name}
                </Link>
              </td>
            )}
            <td>
              <MoneyStatusChip status={invoice.display_status} />
            </td>
            <td className="num mono">{formatPrice(invoice.total_cents)}</td>
            <td className="num mono">{invoice.owed_cents === null ? '' : formatPrice(invoice.owed_cents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
