import { type FormEvent, type RefObject, useRef, useState } from 'react'
import { ConflictMessage, errorsFrom, Field, invalid } from '../../components/FormDialog'
import { Detail } from '../../components/RecordPage'
import { formatDateTime } from '../../lib/format'
import { useSave } from '../../lib/save'
import { api } from '../api'
import { formatTaxRate, parseTaxRate, parseTerms } from '../lib/rules'
import type { CompanySettings, CompanySettingsInput } from '../types'

// The time of the last change is shown in the app's own time zone, as the date in the top bar is.
const APP_ZONE = 'America/New_York'

interface Props {
  settings: CompanySettings
  saved: boolean
  onSaved: () => void
}

/**
 * The company settings form, always open on the page. The page draws a new one after each save, with the new
 * version, so the next save doesn't warn about the person's own change.
 */
export default function SettingsForm({ settings, saved, onSaved }: Props) {
  const { record, formKey, save, conflict } = useSave(settings, onSaved)
  const form = useRef<HTMLFormElement>(null)
  const current = record ?? settings
  return (
    <>
      {conflict && <ConflictMessage conflict={conflict} submit={() => form.current?.requestSubmit()} />}
      <Fields
        key={formKey}
        formRef={form}
        settings={current}
        // After "Load the latest", what is in the form is someone else's change, not this person's save.
        saved={saved && current === settings}
        save={(input) => save((version) => api.updateSettings(input, version))}
      />
    </>
  )
}

type Values = Record<
  | 'name'
  | 'address'
  | 'email'
  | 'phone'
  | 'tax_label'
  | 'tax_rate'
  | 'payment_terms'
  | 'quote_prefix'
  | 'invoice_prefix',
  string
>

/** What the form sends, or the messages to show beside the fields. The backend checks everything again. */
function check(values: Values): { input: CompanySettingsInput } | { errors: Record<string, string> } {
  const rate = parseTaxRate(values.tax_rate)
  const terms = parseTerms(values.payment_terms)
  const errors: Record<string, string> = {}
  if (!values.name.trim()) errors.name = 'Enter a company name.'
  if ('error' in rate) errors.tax_rate_thousandths = rate.error
  if ('error' in terms) errors.payment_terms_days = terms.error
  if ('error' in rate || 'error' in terms || Object.keys(errors).length > 0) return { errors }
  const optional = (text: string) => text.trim() || null
  return {
    input: {
      name: values.name.trim(),
      address: optional(values.address),
      email: optional(values.email),
      phone: optional(values.phone),
      tax_label: optional(values.tax_label),
      tax_rate_thousandths: rate.thousandths,
      payment_terms_days: terms.days,
      quote_prefix: values.quote_prefix.trim(),
      invoice_prefix: values.invoice_prefix.trim(),
    },
  }
}

function Fields({
  settings,
  saved,
  save,
  formRef,
}: {
  settings: CompanySettings
  saved: boolean
  save: (input: CompanySettingsInput) => Promise<unknown>
  formRef: RefObject<HTMLFormElement | null>
}) {
  const [values, setValues] = useState<Values>({
    name: settings.name,
    address: settings.address ?? '',
    email: settings.email ?? '',
    phone: settings.phone ?? '',
    tax_label: settings.tax_label ?? '',
    tax_rate: formatTaxRate(settings.tax_rate_thousandths),
    payment_terms: String(settings.payment_terms_days),
    quote_prefix: settings.quote_prefix,
    invoice_prefix: settings.invoice_prefix,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  // "Saved." goes away once a field is changed again.
  const [edited, setEdited] = useState(false)
  const set = (field: keyof Values) => (e: { target: { value: string } }) => {
    setValues({ ...values, [field]: e.target.value })
    setEdited(true)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const checked = check(values)
    if ('errors' in checked) return setErrors(checked.errors)
    setErrors({})
    setBusy(true)
    try {
      await save(checked.input)
    } catch (err) {
      setErrors(errorsFrom(err))
    } finally {
      setBusy(false)
    }
  }

  const input = (id: string, field: keyof Values, error?: string, extra: object = {}) => (
    <input id={id} value={values[field]} onChange={set(field)} {...invalid(id, error)} {...extra} />
  )

  return (
    <form ref={formRef} className="form" onSubmit={submit} noValidate>
      {errors.form && <p className="form-error">{errors.form}</p>}
      <Field id="settings-name" label="Company name" required error={errors.name} wide>
        {input('settings-name', 'name', errors.name)}
      </Field>
      <Field id="settings-address" label="Address" error={errors.address} wide>
        <textarea
          id="settings-address"
          value={values.address}
          onChange={set('address')}
          {...invalid('settings-address', errors.address)}
        />
      </Field>
      <Field id="settings-email" label="Email" error={errors.email}>
        {input('settings-email', 'email', errors.email, { type: 'email' })}
      </Field>
      <Field id="settings-phone" label="Phone" error={errors.phone}>
        {input('settings-phone', 'phone', errors.phone, { type: 'tel' })}
      </Field>
      <Field id="settings-tax-label" label="Tax label" error={errors.tax_label}>
        {input('settings-tax-label', 'tax_label', errors.tax_label)}
      </Field>
      <Field id="settings-tax-rate" label="Tax rate (%)" required error={errors.tax_rate_thousandths}>
        {input('settings-tax-rate', 'tax_rate', errors.tax_rate_thousandths, {
          inputMode: 'decimal',
          className: 'mono',
        })}
      </Field>
      <Field id="settings-terms" label="Payment terms (days)" required error={errors.payment_terms_days}>
        {input('settings-terms', 'payment_terms', errors.payment_terms_days, {
          inputMode: 'numeric',
          className: 'mono',
        })}
      </Field>
      <div />
      <Field id="settings-quote-prefix" label="Quote number prefix" required error={errors.quote_prefix}>
        {input('settings-quote-prefix', 'quote_prefix', errors.quote_prefix, { className: 'mono' })}
      </Field>
      <Field id="settings-invoice-prefix" label="Invoice number prefix" required error={errors.invoice_prefix}>
        {input('settings-invoice-prefix', 'invoice_prefix', errors.invoice_prefix, { className: 'mono' })}
      </Field>
      <div className="span settings-actions">
        <button type="submit" className="btn primary" disabled={busy}>
          Save
        </button>
        <span className="settings-saved" role="status">
          {saved && !edited && 'Saved.'}
        </span>
        <span className="settings-changed">
          Last changed by {settings.changed_by} on {formatDateTime(settings.changed_at, APP_ZONE)}
        </span>
      </div>
    </form>
  )
}

/** The company settings as plain values, for a read-only person, who can't change them. */
export function SettingsDetails({ settings }: { settings: CompanySettings }) {
  return (
    <>
      <dl className="details">
        <Detail label="Company name" wide>
          {settings.name}
        </Detail>
        <Detail label="Address" wide>
          {settings.address}
        </Detail>
        <Detail label="Email">{settings.email}</Detail>
        <Detail label="Phone">{settings.phone}</Detail>
        <Detail label="Tax label">{settings.tax_label}</Detail>
        <Detail label="Tax rate (%)">{formatTaxRate(settings.tax_rate_thousandths)}</Detail>
        <Detail label="Payment terms (days)">{String(settings.payment_terms_days)}</Detail>
        <Detail label="Quote number prefix">{settings.quote_prefix}</Detail>
        <Detail label="Invoice number prefix">{settings.invoice_prefix}</Detail>
      </dl>
      <p className="settings-changed">
        Last changed by {settings.changed_by} on {formatDateTime(settings.changed_at, APP_ZONE)}
      </p>
    </>
  )
}
