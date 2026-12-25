import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Detail, NotFound, RecordHeader } from '../../../components/RecordPage'
import { formatPrice } from '../../../lib/cents'
import { formatDate } from '../../../lib/format'
import { MoneyStatusChip } from '../../components/Chips'
import { billsApi } from '../api'
import BillButtons from '../components/BillButtons'
import { useMarkUnpaid } from '../components/BillDialogs'
import CategoryDot from '../components/CategoryDot'

export default function BillPage() {
  const id = Number(useParams().id)
  const { data, isError, isFetching } = useQuery({
    queryKey: ['bill', id],
    queryFn: () => billsApi.bill(id),
    retry: false,
  })
  const [dialog, setDialog] = useState<ReactNode>(null)
  const { markUnpaid, error } = useMarkUnpaid()
  if (isError) return <NotFound what="bill" />
  if (!data) return <p className="loading">Loading...</p>
  const amount = (cents: number) => <span className="mono">{formatPrice(cents)}</span>

  return (
    <>
      <RecordHeader
        crumb={
          <Link to="/bills" className="rec">
            Bills
          </Link>
        }
        title={`${data.supplier_name} ${data.number}`}
        fetching={isFetching}
        actions={<BillButtons bill={data} setDialog={setDialog} markUnpaid={markUnpaid} />}
      >
        {' '}
        <MoneyStatusChip status={data.status} />
      </RecordHeader>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <section className="panel">
        <h2 className="ph">Details</h2>
        <dl className="details">
          <Detail label="Supplier">
            <Link className="rec" to={`/organizations/${data.organization_id}`}>
              {data.supplier_name}
            </Link>
          </Detail>
          <Detail label="Bill number">
            <span className="mono">{data.number}</span>
          </Detail>
          <Detail label="Category">
            <CategoryDot category={data.category} />
          </Detail>
          <Detail label="Bill date">{formatDate(data.bill_date, data.time_zone)}</Detail>
          <Detail label="Due date">{formatDate(data.due_date, data.time_zone)}</Detail>
          {data.paid_date && <Detail label="Paid date">{formatDate(data.paid_date, data.time_zone)}</Detail>}
          <Detail label="Amount">{amount(data.amount_cents)}</Detail>
          <Detail label="Tax">{amount(data.tax_cents)}</Detail>
          <Detail label="Total">{amount(data.total_cents)}</Detail>
          <Detail label="Added by">{data.added_by}</Detail>
          <Detail label="Last changed by">{data.changed_by}</Detail>
          <Detail label="Notes" wide>
            {data.notes}
          </Detail>
        </dl>
      </section>
      {dialog}
    </>
  )
}
