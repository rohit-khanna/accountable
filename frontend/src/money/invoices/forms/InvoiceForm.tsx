import { useQuery } from '@tanstack/react-query'
import { type FormEvent, type RefObject, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import ConfirmDialog from '../../../components/ConfirmDialog'
import { ConflictMessage, errorsFrom, Field, invalid } from '../../../components/FormDialog'
import { formatPrice, parsePrice, priceInput } from '../../../lib/cents'
import { formatDate } from '../../../lib/format'
import { useRefresh, useSave } from '../../../lib/save'
import DocumentPreview from '../../components/DocumentPreview'
import type { MoneyDocument } from '../../types'
import { invoicesApi } from '../api'
import type { InvoiceForm as FormValues, InvoiceDetail, PickProduct } from '../types'

// The preview is drawn again this long after the last change.
const PREVIEW_DELAY_MS = 300
const MAX_NOTE = 1000
const QUANTITY_MESSAGE = 'Enter a whole number from 1 to 100,000.'
const MAX_QUANTITY = 100_000
const CENTS_PER_DOLLAR = 100

/** One line as the form holds it, with the quantity and price as typed. */
interface Row {
  key: number
  product_id: number | null
  name: string
  description: string
  quantity: string
  price: string
}

let nextKey = 0
const newKey = () => {
  nextKey += 1
  return nextKey
}

function rowsOf(invoice: InvoiceDetail): Row[] {
  return invoice.lines.map((line) => ({
    key: newKey(),
    product_id: line.product_id,
    name: line.name,
    description: line.description ?? '',
    quantity: String(line.quantity),
    price: priceInput(line.unit_price_cents),
  }))
}

/** What the form sends, or the messages to show beside its lines. The backend checks everything again. */
function check(rows: Row[], note: string): { form: FormValues } | { errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const lines = rows.map((row, i) => {
    const quantity = Number(row.quantity)
    const price = parsePrice(row.price)
    if (row.product_id === null) errors[`product-${i}`] = 'Pick a product from the list.'
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY)
      errors[`quantity-${i}`] = QUANTITY_MESSAGE
    if ('error' in price) errors[`price-${i}`] = price.error
    return {
      product_id: row.product_id ?? 0,
      name: row.name,
      description: row.description.trim() || null,
      quantity,
      unit_price_cents: 'cents' in price ? price.cents : 0,
    }
  })
  if (note.length > MAX_NOTE) errors.note = 'Enter a note of 1,000 characters or fewer.'
  return Object.keys(errors).length ? { errors } : { form: { lines, note: note.trim() || null } }
}

/** The draft invoice's form beside its live preview, which the backend draws from the unsaved form. */
export default function InvoiceForm({ invoice }: { invoice: InvoiceDetail }) {
  const { record, formKey, save, conflict } = useSave(invoice, () => undefined)
  const form = useRef<HTMLFormElement>(null)
  return (
    <>
      {conflict && <ConflictMessage conflict={conflict} submit={() => form.current?.requestSubmit()} />}
      <Fields key={formKey} formRef={form} invoice={record ?? invoice} save={save} />
    </>
  )
}

function Fields({
  invoice,
  save,
  formRef,
}: {
  invoice: InvoiceDetail
  save: ReturnType<typeof useSave<InvoiceDetail>>['save']
  formRef: RefObject<HTMLFormElement | null>
}) {
  const navigate = useNavigate()
  const refresh = useRefresh()
  const { data: products = [] } = useQuery({ queryKey: ['products'], queryFn: invoicesApi.products })
  const active = products.filter((p) => !p.archived)
  const [rows, setRows] = useState<Row[]>(() => rowsOf(invoice))
  const [note, setNote] = useState(invoice.note ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [preview, setPreview] = useState<MoneyDocument>(invoice.document)
  const issuing = useRef(false)

  // Ask the backend for the preview a moment after the last change, so every amount is its own.
  useEffect(() => {
    const checked = check(rows, note)
    if (!('form' in checked)) return
    // A slower answer to an older change must not replace a newer preview.
    let current = true
    const timer = setTimeout(() => {
      invoicesApi
        .preview(invoice.id, checked.form)
        .then((doc) => current && setPreview(doc))
        .catch(() => undefined)
    }, PREVIEW_DELAY_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [rows, note, invoice.id])

  const setRow = (key: number, changes: Partial<Row>) =>
    setRows((all) => all.map((row) => (row.key === key ? { ...row, ...changes } : row)))

  function pickProduct(key: number, product: PickProduct | undefined) {
    if (!product) return setRow(key, { product_id: null })
    setRow(key, {
      product_id: product.id,
      name: product.name,
      description: product.description ?? '',
      price: priceInput(product.price_cents),
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const issue = issuing.current
    issuing.current = false
    const checked = check(rows, note)
    if ('errors' in checked) return setErrors(checked.errors)
    setErrors({})
    setBusy(true)
    try {
      await save((version) =>
        issue
          ? invoicesApi.issue(invoice.id, checked.form, version)
          : invoicesApi.save(invoice.id, checked.form, version),
      )
    } catch (err) {
      // The backend's messages about a line, such as an archived product, don't say which line, so they show
      // above the form. Only the note has a box of its own.
      const found = errorsFrom(err)
      setErrors(found.note || found.form ? found : { form: Object.values(found)[0] })
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    await invoicesApi.remove(invoice.id)
    await refresh()
    navigate(`/deals/${invoice.deal_id}`)
  }

  const subtotal = preview.totals.subtotal_cents
  const limit = invoice.deal_value * CENTS_PER_DOLLAR
  const left = limit - invoice.other_invoiced_cents - subtotal
  return (
    <div className="invoice-split">
      <form ref={formRef} className="panel invoice-form" onSubmit={submit} noValidate aria-label="Draft invoice">
        {errors.form && (
          <p className="form-error" role="alert">
            {errors.form}
          </p>
        )}
        <table className="lines">
          <thead>
            <tr>
              <th>Product</th>
              <th>Description</th>
              <th className="r">Qty</th>
              <th className="r">Unit price</th>
              <th className="r">Amount</th>
              <th>
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.key}>
                <td data-label="Product">
                  <select
                    aria-label={`Line ${i + 1} product`}
                    className="line-input"
                    value={row.product_id ?? ''}
                    onChange={(e) =>
                      pickProduct(
                        row.key,
                        active.find((p) => p.id === Number(e.target.value)),
                      )
                    }
                    {...invalid(`product-${i}`, errors[`product-${i}`])}
                  >
                    <option value="">Pick a product</option>
                    {/* A line keeps its product's name, even if the product is archived since. */}
                    {row.product_id !== null && !active.some((p) => p.id === row.product_id) && (
                      <option value={row.product_id}>{row.name}</option>
                    )}
                    {active.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <LineError id={`product-${i}`} error={errors[`product-${i}`]} />
                </td>
                <td data-label="Description">
                  <input
                    aria-label={`Line ${i + 1} description`}
                    className="line-input"
                    value={row.description}
                    onChange={(e) => setRow(row.key, { description: e.target.value })}
                  />
                </td>
                <td data-label="Qty">
                  <input
                    aria-label={`Line ${i + 1} quantity`}
                    className="line-input mono r"
                    inputMode="numeric"
                    value={row.quantity}
                    onChange={(e) => setRow(row.key, { quantity: e.target.value })}
                    {...invalid(`quantity-${i}`, errors[`quantity-${i}`])}
                  />
                  <LineError id={`quantity-${i}`} error={errors[`quantity-${i}`]} />
                </td>
                <td data-label="Unit price">
                  <input
                    aria-label={`Line ${i + 1} unit price`}
                    className="line-input mono r"
                    inputMode="decimal"
                    value={row.price}
                    onChange={(e) => setRow(row.key, { price: e.target.value })}
                    {...invalid(`price-${i}`, errors[`price-${i}`])}
                  />
                  <LineError id={`price-${i}`} error={errors[`price-${i}`]} />
                </td>
                <td className="r mono" data-label="Amount">
                  {preview.lines[i] ? formatPrice(preview.lines[i].amount_cents) : ''}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn small"
                    aria-label={`Remove line ${i + 1}`}
                    onClick={() => setRows((all) => all.filter((other) => other.key !== row.key))}
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button
          type="button"
          className="btn small"
          onClick={() =>
            setRows((all) => [
              ...all,
              { key: newKey(), product_id: null, name: '', description: '', quantity: '1', price: '' },
            ])
          }
        >
          Add a line
        </button>
        <p className="invoice-left" data-testid="left-to-invoice">
          This invoice: <span className="mono">{formatPrice(subtotal)}</span> before tax. Left to invoice on this deal:{' '}
          <span className="mono">{formatPrice(left)}</span> of <span className="mono">{formatPrice(limit)}</span>.
        </p>
        <Field id="invoice-note" label="Note" error={errors.note} wide>
          <textarea
            id="invoice-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            {...invalid('invoice-note', errors.note)}
          />
        </Field>
        <p className="sub">
          Issuing gives the invoice its number, sets today as the issue date and{' '}
          {formatDate(invoice.due_if_issued_today, invoice.time_zone)} as the due date ({invoice.payment_terms_days}{' '}
          days), and keeps today's tax. After that it can't be changed.
        </p>
        <div className="invoice-actions">
          <button type="button" className="btn danger" onClick={() => setDeleting(true)}>
            Delete
          </button>
          <span className="grow" />
          <button type="submit" className="btn" disabled={busy}>
            Save
          </button>
          <button
            type="submit"
            className="btn primary"
            disabled={busy}
            onClick={() => {
              issuing.current = true
            }}
          >
            Issue
          </button>
        </div>
      </form>
      <div className="invoice-preview">
        <DocumentPreview document={preview} />
      </div>
      <ConfirmDialog
        open={deleting}
        title="Delete this draft invoice?"
        description="It is hidden and left out of every figure."
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </div>
  )
}

function LineError({ id, error }: { id: string; error?: string }) {
  if (!error) return null
  return (
    <span className="error" id={`${id}-error`} role="alert">
      {error}
    </span>
  )
}
