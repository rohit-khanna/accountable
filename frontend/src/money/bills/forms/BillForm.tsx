import { type FormEvent, useState } from 'react'
import { errorsFrom, Field, FormButtons, invalid } from '../../../components/FormDialog'
import { priceInput } from '../../../lib/cents'
import { zoneName } from '../../../lib/format'
import { addDays, CATEGORIES, DUE_DAYS, MAX_NUMBER_LENGTH, parseAmounts, todayIn } from '../lib/rules'
import type { Bill, BillInput, Category, Supplier } from '../types'

interface Props {
  bill?: Bill
  /** Fills in the supplier of a new bill, such as from the supplier's page. */
  supplierId?: number
  suppliers: Supplier[]
  save: (input: BillInput) => Promise<unknown>
  onCancel: () => void
}

const ZERO_TAX = '0.00'
// The zone for a new bill's date until a supplier is picked: US Eastern, as for the app's own dates.
const NO_SUPPLIER_ZONE = 'America/New_York'
// A whole date, such as 2026-12-15. A date field can hold part of one while it is being typed.
const WHOLE_DATE = /^\d{4}-\d{2}-\d{2}$/

export default function BillForm({ bill, supplierId, suppliers, save, onCancel }: Props) {
  const [orgId, setOrgId] = useState(String(bill?.organization_id ?? supplierId ?? ''))
  const supplier = suppliers.find((s) => String(s.id) === orgId)
  const [number, setNumber] = useState(bill?.number ?? '')
  const [category, setCategory] = useState<Category | ''>(bill?.category ?? '')
  const [billDate, setBillDate] = useState(bill?.bill_date ?? todayIn(supplier?.time_zone ?? NO_SUPPLIER_ZONE))
  // A new bill's date follows the supplier's today until the person changes it.
  const [billTouched, setBillTouched] = useState(bill !== undefined)
  const [dueDate, setDueDate] = useState(() => bill?.due_date ?? addDays(billDate, DUE_DAYS))
  // The due date follows the bill date until the person changes it. An edit keeps the due date it has.
  const [dueTouched, setDueTouched] = useState(bill !== undefined)
  const [amount, setAmount] = useState(bill ? priceInput(bill.amount_cents) : '')
  const [tax, setTax] = useState(bill ? priceInput(bill.tax_cents) : ZERO_TAX)
  const [notes, setNotes] = useState(bill?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  function pickSupplier(id: string) {
    setOrgId(id)
    const zone = suppliers.find((s) => String(s.id) === id)?.time_zone
    if (billTouched || !zone) return
    const today = todayIn(zone)
    setBillDate(today)
    if (!dueTouched) setDueDate(addDays(today, DUE_DAYS))
  }

  function pickBillDate(day: string) {
    setBillTouched(true)
    setBillDate(day)
    if (!dueTouched && WHOLE_DATE.test(day)) setDueDate(addDays(day, DUE_DAYS))
  }

  /** Checks what the browser can, so the person sees every mistake at once. The backend checks it all again. */
  function check() {
    const amounts = parseAmounts(amount, tax)
    const found: Record<string, string> = { ...amounts.errors }
    if (!orgId) found.organization_id = 'Pick a supplier from the list.'
    if (!number.trim()) found.number = 'Enter the bill number.'
    if (!category) found.category = 'Pick a category.'
    if (!billDate) found.bill_date = 'Enter the bill date.'
    if (!dueDate) found.due_date = 'Enter the due date.'
    else if (dueDate < billDate) found.due_date = "The due date can't be before the bill date."
    return { found, amounts }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const { found, amounts } = check()
    if (Object.keys(found).length > 0 || amounts.amountCents === undefined) return setErrors(found)
    setBusy(true)
    try {
      await save({
        organization_id: Number(orgId),
        number: number.trim(),
        bill_date: billDate,
        due_date: dueDate,
        amount_cents: amounts.amountCents,
        tax_cents: amounts.taxCents ?? 0,
        category: category as Category,
        notes: notes.trim() || null,
      })
    } catch (err) {
      setErrors(errorsFrom(err))
    } finally {
      setBusy(false)
    }
  }

  const zoneHint = supplier && <span className="hint">{zoneName(supplier.time_zone)}</span>

  return (
    <form className="form" onSubmit={submit} noValidate>
      {errors.form && <p className="form-error">{errors.form}</p>}
      <Field id="bill-supplier" label="Supplier" required error={errors.organization_id} wide>
        <select
          id="bill-supplier"
          value={orgId}
          onChange={(e) => pickSupplier(e.target.value)}
          {...invalid('bill-supplier', errors.organization_id)}
        >
          <option value="">Pick a supplier</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="bill-number" label="Bill number" required error={errors.number}>
        <input
          id="bill-number"
          value={number}
          maxLength={MAX_NUMBER_LENGTH}
          onChange={(e) => setNumber(e.target.value)}
          {...invalid('bill-number', errors.number)}
        />
      </Field>
      <Field id="bill-category" label="Category" required error={errors.category}>
        <select
          id="bill-category"
          value={category}
          onChange={(e) => setCategory(e.target.value as Category)}
          {...invalid('bill-category', errors.category)}
        >
          <option value="">Pick a category</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="bill-date" label="Bill date" required error={errors.bill_date} hint={zoneHint}>
        <input
          id="bill-date"
          type="date"
          value={billDate}
          onChange={(e) => pickBillDate(e.target.value)}
          {...invalid('bill-date', errors.bill_date)}
        />
      </Field>
      <Field
        id="bill-due"
        label="Due date"
        required
        error={errors.due_date}
        hint={!dueTouched && <span className="hint">30 days after the bill date</span>}
      >
        <input
          id="bill-due"
          type="date"
          value={dueDate}
          onChange={(e) => {
            setDueTouched(true)
            setDueDate(e.target.value)
          }}
          {...invalid('bill-due', errors.due_date)}
        />
      </Field>
      <Field
        id="bill-amount"
        label="Amount ($)"
        required
        error={errors.amount_cents}
        hint={<span className="hint">Before tax</span>}
      >
        <input
          id="bill-amount"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          {...invalid('bill-amount', errors.amount_cents)}
        />
      </Field>
      <Field
        id="bill-tax"
        label="Tax ($)"
        required
        error={errors.tax_cents}
        hint={<span className="hint">As it appears on the bill</span>}
      >
        <input
          id="bill-tax"
          inputMode="decimal"
          value={tax}
          onChange={(e) => setTax(e.target.value)}
          {...invalid('bill-tax', errors.tax_cents)}
        />
      </Field>
      <Field id="bill-notes" label="Notes" wide>
        <textarea id="bill-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormButtons onCancel={onCancel} busy={busy} />
    </form>
  )
}
