import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import FormDialog, { errorsFrom, Field, FormButtons, invalid } from '../../../components/FormDialog'
import { zoneName } from '../../../lib/format'
import { useRefresh, useSave } from '../../../lib/save'
import { billsApi } from '../api'
import BillForm from '../forms/BillForm'
import { todayIn } from '../lib/rules'
import type { Bill } from '../types'

export function BillDialog({ bill, supplierId, onClose }: { bill?: Bill; supplierId?: number; onClose: () => void }) {
  const { record, formKey, save, conflict } = useSave(bill, onClose)
  const suppliers = useQuery({ queryKey: ['bill-suppliers'], queryFn: billsApi.suppliers })
  return (
    <FormDialog open title={record ? `Edit ${record.number}` : 'Add bill'} onClose={onClose} conflict={conflict}>
      {suppliers.data ? (
        <BillForm
          key={formKey}
          bill={record}
          supplierId={supplierId}
          suppliers={suppliers.data}
          onCancel={onClose}
          save={(input) =>
            save((version) => (record ? billsApi.updateBill(record.id, input, version) : billsApi.createBill(input)))
          }
        />
      ) : (
        <p className="loading">Loading suppliers...</p>
      )}
    </FormDialog>
  )
}

/** Asks for the paid date, which starts as today in the supplier's time zone. */
export function PaidDialog({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const { record, save, conflict } = useSave(bill, onClose)
  const [paidDate, setPaidDate] = useState(todayIn(bill.time_zone))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!paidDate) return setErrors({ paid_date: 'Enter the paid date.' })
    setBusy(true)
    try {
      await save((version) => billsApi.markPaid(bill.id, paidDate, version))
    } catch (err) {
      setErrors(errorsFrom(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormDialog open title={`Mark ${(record ?? bill).number} paid`} onClose={onClose} conflict={conflict}>
      <form className="form" onSubmit={submit} noValidate>
        {errors.form && <p className="form-error">{errors.form}</p>}
        <Field
          id="bill-paid"
          label="Paid date"
          required
          error={errors.paid_date}
          wide
          hint={
            <span className="hint">{zoneName(bill.time_zone)}. Not in the future, and not before the bill date.</span>
          }
        >
          <input
            id="bill-paid"
            type="date"
            value={paidDate}
            onChange={(e) => setPaidDate(e.target.value)}
            {...invalid('bill-paid', errors.paid_date)}
          />
        </Field>
        <FormButtons onCancel={onClose} busy={busy} label="Mark paid" />
      </form>
    </FormDialog>
  )
}

/** Marks a paid bill unpaid at once, then loads the data again. Says why if it fails. */
export function useMarkUnpaid() {
  const refresh = useRefresh()
  const [error, setError] = useState<string | null>(null)
  async function markUnpaid(bill: Bill) {
    setError(null)
    try {
      await billsApi.markUnpaid(bill.id, bill.version)
    } catch (err) {
      setError((err as Error).message)
    }
    await refresh()
  }
  return { markUnpaid, error }
}
