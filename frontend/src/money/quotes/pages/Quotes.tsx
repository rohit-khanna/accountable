import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import DataTable, { type Column } from '../../../components/DataTable'
import PageTitle from '../../../components/PageTitle'
import { formatPrice } from '../../../lib/cents'
import { plural } from '../../../lib/format'
import { MoneyStatusChip } from '../../components/Chips'
import TotalsStrip from '../../components/TotalsStrip'
import { api } from '../api'
import { plainDate } from '../dates'
import type { Quote, QuoteList, ShownStatus } from '../types'

const STRIP: { status: ShownStatus; label: string }[] = [
  { status: 'draft', label: 'Draft' },
  { status: 'sent', label: 'Sent' },
  { status: 'expired', label: 'Expired' },
  { status: 'accepted', label: 'Accepted' },
  { status: 'declined', label: 'Declined' },
]

const numberLink = (q: Quote) => (
  <Link className="rec mono" to={`/quotes/${q.id}`}>
    {q.number}
  </Link>
)

const columns: Column<Quote>[] = [
  // The id goes up with each quote, so it sorts by number even after the prefix changes.
  { id: 'number', header: 'Number', value: (q) => q.number, sortValue: (q) => q.id, cell: numberLink },
  {
    id: 'status',
    header: 'Status',
    value: (q) => q.shown_status,
    cell: (q) => <MoneyStatusChip status={q.shown_status} />,
  },
  {
    id: 'deal',
    header: 'Deal',
    value: (q) => q.deal_name,
    cell: (q) => (
      <Link className="rec" to={`/deals/${q.deal_id}`}>
        {q.deal_name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (q) => q.organization_name,
    cell: (q) => (
      <Link className="rec" to={`/organizations/${q.organization_id}`}>
        {q.organization_name}
      </Link>
    ),
  },
  {
    id: 'valid_until',
    header: 'Valid until',
    value: (q) => plainDate(q.valid_until),
    sortValue: (q) => Date.parse(q.valid_until),
  },
  {
    id: 'subtotal',
    header: 'Subtotal',
    value: (q) => formatPrice(q.subtotal_cents),
    sortValue: (q) => q.subtotal_cents,
    numeric: true,
  },
  {
    id: 'total',
    header: 'Total',
    value: (q) => formatPrice(q.total_cents),
    sortValue: (q) => q.total_cents,
    numeric: true,
  },
]

// The list's grid puts odd items on the left and even ones on the right.
const item = (q: Quote) => (
  <>
    <Link className="mono" to={`/quotes/${q.id}`}>
      {q.number}
    </Link>
    <span className="mono">{formatPrice(q.total_cents)}</span>
    <span className="sub">
      {q.deal_name} · {q.organization_name}
    </span>
    <MoneyStatusChip status={q.shown_status} />
  </>
)

const stripTotals = (totals: QuoteList['totals']) =>
  STRIP.map(({ status, label }) => ({
    label,
    cents: totals[status].subtotal_cents,
    note: plural(totals[status].count, 'quote'),
  }))

export default function Quotes() {
  const { data, isFetching } = useQuery({ queryKey: ['quotes'], queryFn: () => api.quotes() })
  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Quotes</PageTitle>
      </div>
      {data ? (
        <>
          <TotalsStrip label="Quote totals before tax" totals={stripTotals(data.totals)} />
          <DataTable
            label="Quotes"
            rows={data.quotes}
            columns={columns}
            item={item}
            rowName={(q) => q.number}
            emptyText="Open a deal to create one."
          />
        </>
      ) : (
        <p className="loading">Loading quotes...</p>
      )}
    </>
  )
}
