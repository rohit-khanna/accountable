import { type FormEvent, useState } from 'react'
import { errorsFrom, Field, FormButtons, invalid } from '../../components/FormDialog'
import { allowedStatuses, statusLabel } from '../lib/stages'
import type { Contact, ContactInput, Organization, Status } from '../types'

interface Props {
  contact?: Contact
  organizations: Organization[]
  /** Preset organization when adding from an organization's page. */
  organizationId?: number
  save: (input: ContactInput) => Promise<unknown>
  onCancel: () => void
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const blank = (v: string) => (v.trim() === '' ? null : v.trim())

export default function ContactForm({ contact, organizations, organizationId, save, onCancel }: Props) {
  const [name, setName] = useState(contact?.name ?? '')
  const [email, setEmail] = useState(contact?.email ?? '')
  const [phone, setPhone] = useState(contact?.phone ?? '')
  const [jobTitle, setJobTitle] = useState(contact?.job_title ?? '')
  const [orgId, setOrgId] = useState(String(contact?.organization_id ?? organizationId ?? ''))
  const [status, setStatus] = useState<Status>(contact?.status ?? 'lead')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!name.trim()) found.name = 'Enter a name.'
    if (email.trim() && !EMAIL.test(email.trim()))
      found.email = 'Enter a valid email address, such as jane@example.com.'
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await save({
        name: name.trim(),
        email: blank(email),
        phone: blank(phone),
        job_title: blank(jobTitle),
        organization_id: orgId ? Number(orgId) : null,
        status,
      })
    } catch (err) {
      setErrors(errorsFrom(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {errors.form && <p className="form-error">{errors.form}</p>}
      <Field id="contact-name" label="Name" required error={errors.name} wide>
        <input
          id="contact-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          {...invalid('contact-name', errors.name)}
        />
      </Field>
      <Field id="contact-email" label="Email" error={errors.email}>
        <input
          id="contact-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          {...invalid('contact-email', errors.email)}
        />
      </Field>
      <Field id="contact-phone" label="Phone">
        <input id="contact-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Field id="contact-title" label="Job title">
        <input id="contact-title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
      </Field>
      <Field id="contact-org" label="Organization" error={errors.organization_id}>
        <select id="contact-org" value={orgId} onChange={(e) => setOrgId(e.target.value)}>
          <option value="">No organization</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="contact-status"
        label="Status"
        required
        error={errors.status}
        wide
        hint={contact && <span className="hint">A status can move forward only.</span>}
      >
        <select id="contact-status" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          {allowedStatuses(contact?.status ?? null).map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
      </Field>
      <FormButtons onCancel={onCancel} busy={busy} />
    </form>
  )
}
