import { type FormEvent, useState } from 'react'
import ConfirmDialog from '../../components/ConfirmDialog'
import { errorsFrom, Field, FormButtons, invalid } from '../../components/FormDialog'
import { WarningIcon } from '../../components/Icons'
import { canHaveDeals } from '../lib/organizations'
import { formStageOptions, isOpen, moveKind, stageLabel, usualProbability } from '../lib/stages'
import type { Contact, Deal, DealInput, Organization, Stage } from '../types'

interface Props {
  deal?: Deal
  organizations: Organization[]
  contacts: Contact[]
  /** Presets when adding from a pipeline column or a record page. */
  stage?: Stage
  organizationId?: number
  mainContactId?: number
  save: (input: DealInput) => Promise<unknown>
  /** Reopen a closed deal at an open stage, with the form's values. */
  reopen?: (stage: Stage, input: DealInput) => Promise<unknown>
  onCancel: () => void
}

export default function DealForm(props: Props) {
  const { deal, organizations, contacts, save, reopen, onCancel } = props
  const startStage = deal?.stage ?? props.stage ?? 'new'
  const [name, setName] = useState(deal?.name ?? '')
  const [orgId, setOrgId] = useState(String(deal?.organization_id ?? props.organizationId ?? ''))
  const [stage, setStage] = useState<Stage>(startStage)
  const [value, setValue] = useState(deal ? String(deal.value) : '')
  const [probability, setProbability] = useState(String(deal?.probability ?? usualProbability(startStage)))
  const [planned, setPlanned] = useState(deal?.planned_close_date ?? '')
  const [actual, setActual] = useState(deal?.actual_close_date ?? '')
  const [contactId, setContactId] = useState(String(deal?.main_contact_id ?? props.mainContactId ?? ''))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState<DealInput | null>(null)

  const org = organizations.find((o) => String(o.id) === orgId)

  function pickStage(next: Stage) {
    setStage(next)
    setProbability(String(usualProbability(next)))
  }

  function check(): DealInput | null {
    const found = dealErrors(name, orgId, value, probability)
    const p = probability.trim()
    setErrors(found)
    if (Object.keys(found).length) return null
    return {
      name: name.trim(),
      organization_id: Number(orgId),
      stage,
      value: Number(value),
      probability: p === '' ? null : Number(p),
      planned_close_date: planned || null,
      actual_close_date: isOpen(stage) ? null : actual || null,
      main_contact_id: contactId ? Number(contactId) : null,
    }
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    try {
      await action()
    } catch (err) {
      setErrors(errorsFrom(err))
      setConfirming(null)
    } finally {
      setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const input = check()
    if (!input) return
    if (deal && reopen && moveKind(deal.stage, stage) === 'reopen') return setConfirming(input)
    run(() => save(input))
  }

  // The actual close date shows for a closed deal staying closed; moving to Won
  // or Lost sets it to today by itself.
  const showActual = deal !== undefined && !isOpen(deal.stage) && stage === deal.stage

  return (
    <form className="form" onSubmit={submit} noValidate>
      {errors.form && <p className="form-error">{errors.form}</p>}
      <Field id="deal-name" label="Name" required error={errors.name} wide>
        <input
          id="deal-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          {...invalid('deal-name', errors.name)}
        />
      </Field>
      <Field id="deal-org" label="Organization" required error={errors.organization_id}>
        <select
          id="deal-org"
          value={orgId}
          onChange={(e) => setOrgId(e.target.value)}
          {...invalid('deal-org', errors.organization_id)}
        >
          <option value="">Pick an organization</option>
          {organizations.filter(canHaveDeals).map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="deal-stage" label="Stage" required error={errors.stage}>
        <select id="deal-stage" value={stage} onChange={(e) => pickStage(e.target.value as Stage)}>
          {formStageOptions(deal?.stage ?? null).map((s) => (
            <option key={s} value={s}>
              {stageLabel(s)}
            </option>
          ))}
        </select>
      </Field>
      <Field id="deal-value" label="Value in US dollars" required error={errors.value}>
        <input
          id="deal-value"
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          {...invalid('deal-value', errors.value)}
        />
      </Field>
      <Field id="deal-probability" label="Probability of close (%)" error={errors.probability}>
        <input
          id="deal-probability"
          inputMode="numeric"
          value={probability}
          onChange={(e) => setProbability(e.target.value)}
          {...invalid('deal-probability', errors.probability)}
        />
      </Field>
      <Field
        id="deal-planned"
        label="Planned close date"
        error={errors.planned_close_date}
        hint={org && <span className="hint">In {org.name}'s time zone</span>}
      >
        <input id="deal-planned" type="date" value={planned} onChange={(e) => setPlanned(e.target.value)} />
      </Field>
      {showActual ? (
        <Field id="deal-actual" label="Actual close date" error={errors.actual_close_date}>
          <input id="deal-actual" type="date" value={actual} onChange={(e) => setActual(e.target.value)} />
        </Field>
      ) : (
        <div />
      )}
      <MainContactField
        org={org}
        contacts={contacts}
        contactId={contactId}
        onChange={setContactId}
        error={errors.main_contact_id}
      />
      <FormButtons onCancel={onCancel} busy={busy} />
      {deal && reopen && (
        <ConfirmDialog
          open={confirming !== null}
          title={`Reopen ${deal.name}?`}
          description={`${deal.name} is ${stageLabel(deal.stage)}. Reopening it creates a new deal at ${stageLabel(stage)} and leaves this one as it is.`}
          confirmLabel="Reopen as a new deal"
          onCancel={() => setConfirming(null)}
          onConfirm={() => confirming && run(() => reopen(stage, confirming))}
        />
      )}
    </form>
  )
}

const WHOLE_NUMBER = /^\d+$/
const MAX_PROBABILITY = 100

/** Field errors for the deal form; empty when the values can be saved. */
function dealErrors(name: string, orgId: string, value: string, probability: string): Record<string, string> {
  const found: Record<string, string> = {}
  if (!name.trim()) found.name = 'Enter a name.'
  if (!orgId) found.organization_id = 'Pick an organization.'
  if (!WHOLE_NUMBER.test(value.trim())) found.value = 'Enter a whole number of dollars, zero or more.'
  const p = probability.trim()
  if (p !== '' && (!WHOLE_NUMBER.test(p) || Number(p) > MAX_PROBABILITY)) {
    found.probability = 'Enter a whole number from 0 to 100.'
  }
  return found
}

/** The main contact picker: the organization's own contacts first, with a warning for someone from elsewhere. */
function MainContactField({
  org,
  contacts,
  contactId,
  onChange,
  error,
}: {
  org: Organization | undefined
  contacts: Contact[]
  contactId: string
  onChange: (contactId: string) => void
  error?: string
}) {
  const contact = contacts.find((c) => String(c.id) === contactId)
  const ownContacts = contacts.filter((c) => org && c.organization_id === org.id)
  const otherContacts = contacts.filter((c) => !org || c.organization_id !== org.id)
  const otherOrgWarning =
    org && contact && contact.organization_id !== null && contact.organization_id !== org.id
      ? `${contact.name} works at ${contact.organization_name}, not ${org.name}.`
      : null
  return (
    <Field
      id="deal-contact"
      label="Main contact"
      error={error}
      wide
      hint={
        otherOrgWarning && (
          <span className="warn" role="status">
            <WarningIcon size={15} />
            {otherOrgWarning}
          </span>
        )
      }
    >
      <select id="deal-contact" value={contactId} onChange={(e) => onChange(e.target.value)}>
        <option value="">No main contact</option>
        {org && ownContacts.length > 0 && (
          <optgroup label={`At ${org.name}`}>
            {ownContacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label={org ? 'Other contacts' : 'All contacts'}>
          {otherContacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.organization_name ? `, ${c.organization_name}` : ''}
            </option>
          ))}
        </optgroup>
      </select>
    </Field>
  )
}
