import { type FormEvent, useState } from 'react'
import { errorsFrom, Field, FormButtons, invalid } from '../../components/FormDialog'
import type { Zone } from '../../types'
import type { Organization, OrganizationInput } from '../types'

interface Props {
  organization?: Organization
  zones: Zone[]
  save: (input: OrganizationInput) => Promise<unknown>
  onCancel: () => void
}

const blank = (v: string) => (v.trim() === '' ? null : v.trim())

export default function OrganizationForm({ organization, zones, save, onCancel }: Props) {
  const [name, setName] = useState(organization?.name ?? '')
  const [website, setWebsite] = useState(organization?.website ?? '')
  const [industry, setIndustry] = useState(organization?.industry ?? '')
  const [zone, setZone] = useState(organization?.time_zone ?? 'America/New_York')
  const [notes, setNotes] = useState(organization?.notes ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setErrors({ name: 'Enter a name.' })
    setBusy(true)
    try {
      await save({
        name: name.trim(),
        website: blank(website),
        industry: blank(industry),
        notes: blank(notes),
        time_zone: zone,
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
      <Field id="org-name" label="Name" required error={errors.name} wide>
        <input
          id="org-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          {...invalid('org-name', errors.name)}
        />
      </Field>
      <Field id="org-website" label="Website">
        <input id="org-website" value={website} onChange={(e) => setWebsite(e.target.value)} />
      </Field>
      <Field id="org-industry" label="Industry">
        <input id="org-industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
      </Field>
      <Field id="org-zone" label="Time zone" required error={errors.time_zone} wide>
        <select id="org-zone" value={zone} onChange={(e) => setZone(e.target.value)}>
          {zones.map((z) => (
            <option key={z.name} value={z.name}>
              {z.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="org-notes" label="Notes" wide>
        <textarea id="org-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <FormButtons onCancel={onCancel} busy={busy} />
    </form>
  )
}
