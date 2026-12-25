import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import DataTable, { type Column } from '../../../components/DataTable'
import PageTitle from '../../../components/PageTitle'
import { formatPrice } from '../../../lib/cents'
import { formatDate, plural } from '../../../lib/format'
import { MoneyStatusChip } from '../../components/Chips'
import TotalsStrip from '../../components/TotalsStrip'
import { billsApi } from '../api'
import BillButtons from '../components/BillButtons'
import { BillDialog, useMarkUnpaid } from '../components/BillDialogs'
import CategoryDot from '../components/CategoryDot'
import { type BillFilter, categoryLabel, FILTERS, matchesFilter } from '../lib/rules'
import type { Bill, Summed } from '../types'

const columns: Column<Bill>[] = [
  {
    id: 'supplier',
    header: 'Supplier',
    value: (b) => b.supplier_name,
    cell: (b) => (
      <Link className="rec" to={`/organizations/${b.organization_id}`}>
        {b.supplier_name}
      </Link>
    ),
  },
  {
    id: 'number',
    header: 'Bill number',
    value: (b) => b.number,
    cell: (b) => (
      <Link className="rec mono" to={`/bills/${b.id}`}>
        {b.number}
      </Link>
    ),
  },
  {
    id: 'category',
    header: 'Category',
    value: (b) => categoryLabel(b.category),
    cell: (b) => <CategoryDot category={b.category} />,
  },
  {
    id: 'bill_date',
    header: 'Bill date',
    value: (b) => formatDate(b.bill_date, b.time_zone),
    sortValue: (b) => Date.parse(b.bill_date),
    searchable: false,
  },
  {
    id: 'due_date',
    header: 'Due date',
    value: (b) => formatDate(b.due_date, b.time_zone),
    sortValue: (b) => Date.parse(b.due_date),
    searchable: false,
  },
  {
    id: 'total',
    header: 'Total',
    value: (b) => formatPrice(b.total_cents),
    sortValue: (b) => b.total_cents,
    numeric: true,
  },
  {
    id: 'status',
    header: 'Status',
    value: (b) => b.status,
    cell: (b) => <MoneyStatusChip status={b.status} />,
    searchable: false,
  },
]

// The list's grid puts odd items on the left and even ones on the right. Its first link opens the bill.
const item = (b: Bill) => (
  <>
    <Link to={`/bills/${b.id}`}>{b.supplier_name}</Link>
    <span className="mono">{formatPrice(b.total_cents)}</span>
    <span className="sub mono">{b.number}</span>
    <MoneyStatusChip status={b.status} />
    <span className="sub">Due {formatDate(b.due_date, b.time_zone)}</span>
  </>
)

const note = (summed: Summed) => plural(summed.count, 'bill')

export default function Bills() {
  const { data, isFetching } = useQuery({ queryKey: ['bills'], queryFn: () => billsApi.bills() })
  const [filter, setFilter] = useState<BillFilter>('all')
  const [dialog, setDialog] = useState<ReactNode>(null)
  const { markUnpaid, error } = useMarkUnpaid()
  const rows = (data?.bills ?? []).filter((b) => matchesFilter(b, filter))

  const tools = (
    <fieldset className="segmented" aria-label="Filter by status">
      {FILTERS.map((f) => (
        <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
          {f.label}
        </button>
      ))}
    </fieldset>
  )

  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Bills</PageTitle>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {data ? (
        <>
          <TotalsStrip
            label="Bill totals"
            totals={[
              { label: 'Unpaid', cents: data.totals.unpaid.total_cents, note: note(data.totals.unpaid) },
              { label: 'Overdue', cents: data.totals.overdue.total_cents, note: note(data.totals.overdue) },
              {
                label: 'Paid, last 12 months',
                cents: data.totals.paid_12_months.total_cents,
                note: note(data.totals.paid_12_months),
              },
            ]}
          />
          <DataTable
            label="Bills"
            rows={rows}
            columns={columns}
            item={item}
            tools={tools}
            initialSort={{ id: 'due_date', desc: true }}
            addLabel="Add bill"
            rowName={(b) => b.number}
            onAdd={() => setDialog(<BillDialog onClose={() => setDialog(null)} />)}
            actions={(b) => <BillButtons bill={b} setDialog={setDialog} markUnpaid={markUnpaid} small />}
          />
        </>
      ) : (
        <p className="loading">Loading bills...</p>
      )}
      {dialog}
    </>
  )
}
