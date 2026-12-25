import { useState } from 'react'
import ConfirmDialog from '../../../components/ConfirmDialog'
import { formatPrice } from '../../../lib/cents'
import { formatDate } from '../../../lib/format'
import { useRefresh } from '../../../lib/save'
import { useReadOnly } from '../../../lib/session'
import { invoicesApi } from '../api'
import type { InvoiceDetail, Payment } from '../types'

/** An invoice's payments, each with a Delete that asks first. */
export default function PaymentsTable({ invoice }: { invoice: InvoiceDetail }) {
  const refresh = useRefresh()
  const [deleting, setDeleting] = useState<Payment | null>(null)
  // A read-only person sees the payments without Delete.
  const readOnly = useReadOnly()
  if (invoice.payments.length === 0) return <p className="sub">No payments yet.</p>
  const owedAfter = (payment: Payment) => formatPrice((invoice.owed_cents ?? 0) + payment.amount_cents)
  return (
    <>
      <div className="payments-wrap">
        <table className="data payments" aria-label="Payments">
          <thead>
            <tr>
              <th>Date</th>
              <th>Method</th>
              <th>Reference</th>
              <th className="num">Amount</th>
              {!readOnly && (
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {invoice.payments.map((payment) => (
              <tr key={payment.id}>
                <td>{formatDate(payment.paid_on, invoice.time_zone)}</td>
                <td>{payment.method_label}</td>
                <td>{payment.reference}</td>
                <td className="num mono">{formatPrice(payment.amount_cents)}</td>
                {!readOnly && (
                  <td className="row-actions">
                    <button
                      type="button"
                      className="btn small danger"
                      aria-label={`Delete the payment of ${formatPrice(payment.amount_cents)}`}
                      onClick={() => setDeleting(payment)}
                    >
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {deleting && (
        <ConfirmDialog
          open
          title="Delete this payment?"
          description={`Delete the payment of ${formatPrice(deleting.amount_cents)} from ${formatDate(deleting.paid_on, invoice.time_zone).replace(/ \S+$/, '')}? ${invoice.number} will owe ${owedAfter(deleting)} again.`}
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            await invoicesApi.removePayment(invoice.id, deleting.id)
            await refresh()
            setDeleting(null)
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  )
}
