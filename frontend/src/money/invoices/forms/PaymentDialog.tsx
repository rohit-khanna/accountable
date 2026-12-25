import { type FormEvent, useState } from 'react'
import FormDialog, { errorsFrom, Field, FormButtons, invalid } from '../../../components/FormDialog'
import { parsePrice, priceInput } from '../../../lib/cents'
import { toLocalInput } from '../../../lib/format'
import { useRefresh } from '../../../lib/save'
import { invoicesApi } from '../api'
import type { InvoiceDetail, PaymentMethod } from '../types'

const MAX_REFERENCE = 100
const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
  { value: 'check', label: 'Check' },
  { value: 'cash', label: 'Cash' },
  { value: 'other', label: 'Other' },
]

/** Record a payment against an issued invoice. It starts with today's date and what's still owed. */
export default function PaymentDialog({ invoice, onClose }: { invoice: InvoiceDetail; onClose: () => void }) {
  const refresh = useRefresh()
  const [paidOn, setPaidOn] = useState(toLocalInput(new Date(), invoice.time_zone).slice(0, 10))
  const [amount, setAmount] = useState(priceInput(invoice.owed_cents ?? 0))
  const [method, setMethod] = useState<PaymentMethod | ''>('')
  const [reference, setReference] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const price = parsePrice(amount)
    const found: Record<string, string> = {}
    if (!paidOn) found.paid_on = 'Enter a date.'
    if ('error' in price) found.amount_cents = price.error
    if (!method) found.method = 'Choose a payment method.'
    if (reference.length > MAX_REFERENCE) found.reference = 'Enter a reference of 100 characters or fewer.'
    if (Object.keys(found).length || !('cents' in price) || !method) return setErrors(found)
    setErrors({})
    setBusy(true)
    try {
      await invoicesApi.addPayment(invoice.id, {
        paid_on: paidOn,
        amount_cents: price.cents,
        method,
        reference: reference.trim() || null,
      })
      await refresh()
      onClose()
    } catch (err) {
      setErrors(errorsFrom(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog open title="Record payment" onClose={onClose}>
      <form className="form" onSubmit={submit} noValidate>
        {errors.form && <p className="form-error">{errors.form}</p>}
        <Field id="payment-date" label="Date" required error={errors.paid_on}>
          <input
            id="payment-date"
            type="date"
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
            {...invalid('payment-date', errors.paid_on)}
          />
        </Field>
        <Field id="payment-amount" label="Amount ($)" required error={errors.amount_cents}>
          <input
            id="payment-amount"
            className="mono"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            {...invalid('payment-amount', errors.amount_cents)}
          />
        </Field>
        <Field id="payment-method" label="Method" required error={errors.method}>
          <select
            id="payment-method"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            {...invalid('payment-method', errors.method)}
          >
            <option value="">Choose a method</option>
            {METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="payment-reference" label="Reference" error={errors.reference}>
          <input
            id="payment-reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            {...invalid('payment-reference', errors.reference)}
          />
        </Field>
        <FormButtons onCancel={onClose} busy={busy} label="Record payment" />
      </form>
    </FormDialog>
  )
}
