import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { saveFile } from '../../../api'
import ConfirmDialog from '../../../components/ConfirmDialog'
import { Detail, NotFound, RecordHeader } from '../../../components/RecordPage'
import { formatDate } from '../../../lib/format'
import { useRefresh } from '../../../lib/save'
import { useReadOnly } from '../../../lib/session'
import { MoneyStatusChip } from '../../components/Chips'
import DocumentPreview from '../../components/DocumentPreview'
import PaidBar from '../../components/PaidBar'
import { invoicesApi } from '../api'
import PaymentsTable from '../components/PaymentsTable'
import InvoiceForm from '../forms/InvoiceForm'
import PaymentDialog from '../forms/PaymentDialog'
import type { InvoiceDetail } from '../types'

/** An invoice: a draft's form beside its live preview, or an issued invoice with its payments. */
export default function InvoicePage() {
  const id = Number(useParams().id)
  const { data, isError, isFetching } = useQuery({ queryKey: ['invoice', id], queryFn: () => invoicesApi.invoice(id) })
  const refresh = useRefresh()
  const [paying, setPaying] = useState(false)
  const [voiding, setVoiding] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // A read-only person sees a draft as its document, and gets only Download PDF.
  const readOnly = useReadOnly()
  if (isError) return <NotFound what="invoice" />
  if (!data) return <p className="loading">Loading...</p>

  const canPay = !readOnly && data.status === 'issued' && (data.owed_cents ?? 0) > 0
  const canVoid = !readOnly && data.status === 'issued' && data.payments.length === 0
  const editing = data.status === 'draft' && !readOnly
  async function downloadPdf() {
    setError(null)
    try {
      saveFile(await invoicesApi.pdf(id), `${data?.number}.pdf`)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const actions = editing ? (
    false
  ) : (
    <>
      <button type="button" className="btn" onClick={downloadPdf}>
        Download PDF
      </button>
      {canPay && (
        <button type="button" className="btn primary" onClick={() => setPaying(true)}>
          Record payment
        </button>
      )}
      {canVoid && (
        <button type="button" className="btn danger" onClick={() => setVoiding(true)}>
          Void
        </button>
      )}
    </>
  )

  return (
    <>
      <RecordHeader
        crumb={<Link to="/invoices">Invoices</Link>}
        title={data.number ?? 'Draft invoice'}
        fetching={isFetching}
        actions={actions}
      >
        {' '}
        <MoneyStatusChip status={data.display_status} />
      </RecordHeader>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {editing ? <InvoiceForm invoice={data} /> : <IssuedInvoice invoice={data} />}
      {paying && <PaymentDialog invoice={data} onClose={() => setPaying(false)} />}
      <ConfirmDialog
        open={voiding}
        title={`Void ${data.number}?`}
        description="It keeps its number and is marked VOID. This can't be undone."
        confirmLabel="Void"
        danger
        onConfirm={async () => {
          await invoicesApi.void(id)
          await refresh()
          setVoiding(false)
        }}
        onCancel={() => setVoiding(false)}
      />
    </>
  )
}

function IssuedInvoice({ invoice }: { invoice: InvoiceDetail }) {
  return (
    <div className="invoice-split">
      <div className="stack">
        <section className="panel">
          <h2 className="ph">Details</h2>
          <dl className="details">
            <Detail label="Deal">
              <Link className="rec" to={`/deals/${invoice.deal_id}`}>
                {invoice.deal_name}
              </Link>
            </Detail>
            <Detail label="Organization">
              <Link className="rec" to={`/organizations/${invoice.organization_id}`}>
                {invoice.organization_name}
              </Link>
            </Detail>
            <Detail label="Issued">{formatDate(invoice.issue_date, invoice.time_zone)}</Detail>
            <Detail label="Due">{formatDate(invoice.due_date, invoice.time_zone)}</Detail>
          </dl>
          {invoice.paid_cents !== null && invoice.owed_cents !== null && (
            <PaidBar className="page-paid" paid={{ paid_cents: invoice.paid_cents, owed_cents: invoice.owed_cents }} />
          )}
        </section>
        {invoice.status !== 'void' && (
          <section className="panel" aria-labelledby="payments-h">
            <h2 className="ph" id="payments-h">
              Payments
            </h2>
            <PaymentsTable invoice={invoice} />
          </section>
        )}
      </div>
      <div className="invoice-preview">
        <DocumentPreview document={invoice.document} />
      </div>
    </div>
  )
}
