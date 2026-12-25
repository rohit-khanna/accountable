import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import { PlusIcon } from '../../../components/Icons'
import type { OrganizationPanelProps } from '../../../components/Panels'
import { formatPrice } from '../../../lib/cents'
import { formatDate } from '../../../lib/format'
import { useReadOnly } from '../../../lib/session'
import { MoneyStatusChip } from '../../components/Chips'
import { billsApi } from '../api'
import { BillDialog } from './BillDialogs'

/** A supplier's bills, newest bill date first, on its organization page. A customer has no bills, so no panel. */
export default function SupplierBills({ organization }: OrganizationPanelProps) {
  const isSupplier = organization.type !== 'customer'
  const { data } = useQuery({
    queryKey: ['bills', organization.id],
    queryFn: () => billsApi.bills(organization.id),
    enabled: isSupplier,
  })
  const [dialog, setDialog] = useState<ReactNode>(null)
  const readOnly = useReadOnly()
  if (!isSupplier) return null
  const rows = [...(data?.bills ?? [])].sort((a, b) => b.bill_date.localeCompare(a.bill_date))

  return (
    <section className="panel">
      <div className="ph">
        <h2>Bills</h2>
        {!readOnly && (
          <button
            type="button"
            className="btn small"
            onClick={() => setDialog(<BillDialog supplierId={organization.id} onClose={() => setDialog(null)} />)}
          >
            <PlusIcon size={14} />
            Add bill
          </button>
        )}
      </div>
      {!data ? (
        <p className="loading">Loading bills...</p>
      ) : rows.length === 0 ? (
        <p className="fu-none">No bills yet.</p>
      ) : (
        <ul className="list" aria-label="Bills">
          {rows.map((b) => (
            <li key={b.id}>
              <Link className="rec mono" to={`/bills/${b.id}`}>
                {b.number}
              </Link>
              <span className="meta-r">
                <span className="muted">Due {formatDate(b.due_date, b.time_zone)}</span>
                <span className="mono">{formatPrice(b.total_cents)}</span>
                <MoneyStatusChip status={b.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </section>
  )
}
