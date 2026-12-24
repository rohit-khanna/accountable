import { type FormEvent, useState } from 'react'
import { errorsFrom, Field, FormButtons, invalid } from '../../components/FormDialog'
import { toLocalInput, zoneName } from '../../lib/format'
import type { ActivityInput, Entry, Kind } from '../types'

interface Props {
  /** The contact or deal it relates to; it can't be changed after. */
  target: { contact_id: number | null; deal_id: number | null; time_zone: string }
  activity?: Entry
  save: (input: ActivityInput) => Promise<unknown>
  onCancel: () => void
  /** For tests: the current time. */
  now?: Date
}

const KINDS: { id: Kind; label: string }[] = [
  { id: 'note', label: 'Note' },
  { id: 'call', label: 'Call' },
  { id: 'email', label: 'Email' },
]

export default function ActivityForm({ target, activity, save, onCancel, now }: Props) {
  const zone = target.time_zone
  const [kind, setKind] = useState<Kind>((activity?.kind as Kind) ?? 'note')
  const [description, setDescription] = useState(activity?.description ?? '')
  const [when, setWhen] = useState(toLocalInput(activity?.happened_at ?? now ?? new Date(), zone))
  const [followUp, setFollowUp] = useState(activity?.follow_up_date ?? '')
  const [done, setDone] = useState(activity?.done ?? false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const found: Record<string, string> = {}
    if (!description.trim()) found.description = 'Enter a description.'
    if (!when) found.happened_at = 'Enter when it happened.'
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await save({
        kind,
        contact_id: target.contact_id,
        deal_id: target.deal_id,
        description: description.trim(),
        happened_at: when,
        follow_up_date: followUp || null,
        done: followUp ? done : false,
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
      <Field id="act-kind" label="Type" required error={errors.kind}>
        <select id="act-kind" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          {KINDS.map((k) => (
            <option key={k.id} value={k.id}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      <Field id="act-when" label={`When it happened (${zoneName(zone)})`} required error={errors.happened_at}>
        <input
          id="act-when"
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          {...invalid('act-when', errors.happened_at)}
        />
      </Field>
      <Field id="act-description" label="Description" required error={errors.description} wide>
        <textarea
          id="act-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          {...invalid('act-description', errors.description)}
        />
      </Field>
      <Field id="act-follow" label="Follow-up date" error={errors.follow_up_date}>
        <input id="act-follow" type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
      </Field>
      {followUp ? (
        <div className="field check-field" style={{ alignSelf: 'end', paddingBottom: 8 }}>
          <input id="act-done" type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />
          <label htmlFor="act-done">Done</label>
        </div>
      ) : (
        <div />
      )}
      <FormButtons onCancel={onCancel} busy={busy} />
    </form>
  )
}
