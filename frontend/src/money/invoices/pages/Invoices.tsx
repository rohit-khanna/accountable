import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import DataTable, { type Column } from '../../../components/DataTable'
import PageTitle from '../../../components/PageTitle'
import { formatPrice } from '../../../lib/cents'
import { formatDate } from '../../../lib/format'
import { MoneyStatusChip } from '../../components/Chips'
import TotalsStrip from '../../components/TotalsStrip'
import { invoicesApi } from '../api'
import type { Invoice } from '../types'

export const invoiceName = (i: Invoice) => i.number ?? 'Draft'

const numberCell = (i: Invoice) => (
  <Link className={`rec${i.number ? ' mono' : ''}`} to={`/invoices/${i.id}`}>
    {invoiceName(i)}
  </Link>
)

const money = (cents: number | null) => (cents === null ? null : formatPrice(cents))

const columns: Column<Invoice>[] = [
  { id: 'number', header: 'Number', value: invoiceName, cell: numberCell },
  {
    id: 'organization',
    header: 'Organization',
    value: (i) => i.organization_name,
    cell: (i) => (
      <Link className="rec" to={`/organizations/${i.organization_id}`}>
        {i.organization_name}
      </Link>
    ),
  },
  {
    id: 'deal',
    header: 'Deal',
    value: (i) => i.deal_name,
    cell: (i) => (
      <Link className="rec" to={`/deals/${i.deal_id}`}>
        {i.deal_name}
      </Link>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    value: (i) => i.display_status,
    cell: (i) => <MoneyStatusChip status={i.display_status} />,
    searchable: false,
  },
  { id: 'issued', header: 'Issued', value: (i) => formatDate(i.issue_date, i.time_zone), searchable: false },
  { id: 'due', header: 'Due', value: (i) => formatDate(i.due_date, i.time_zone), searchable: false },
  {
    id: 'total',
    header: 'Total',
    value: (i) => money(i.total_cents),
    sortValue: (i) => i.total_cents,
    numeric: true,
  },
  {
    id: 'owed',
    header: 'Still owed',
    value: (i) => money(i.owed_cents),
    sortValue: (i) => i.owed_cents ?? -1,
    numeric: true,
  },
]

const item = (i: Invoice) => (
  <>
    <Link to={`/invoices/${i.id}`}>{invoiceName(i)}</Link>
    <MoneyStatusChip status={i.display_status} />
    <span className="sub">
      {i.organization_name} · {i.deal_name}
    </span>
    <span className="mono">{i.owed_cents === null ? formatPrice(i.total_cents) : formatPrice(i.owed_cents)}</span>
  </>
)

export default function Invoices() {
  const { data, isFetching } = useQuery({ queryKey: ['invoices'], queryFn: () => invoicesApi.invoices() })
  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Invoices</PageTitle>
      </div>
      {data ? (
        <>
          <TotalsStrip
            label="Invoice totals"
            totals={[
              { label: 'Still owed', cents: data.owed_cents },
              { label: 'Overdue', cents: data.overdue_cents },
            ]}
          />
          <DataTable
            label="Invoices"
            rows={data.invoices}
            columns={columns}
            item={item}
            rowName={invoiceName}
            emptyText="Invoices are made from a won deal's page."
            actions={() => null}
          />
        </>
      ) : (
        <p className="loading">Loading invoices...</p>
      )}
    </>
  )
}
