import { useQuery } from '@tanstack/react-query'
import {
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { ConflictMessage, errorsFrom, Field, invalid } from '../../components/FormDialog'
import { Detail } from '../../components/RecordPage'
import { formatDateTime } from '../../lib/format'
import { useSave } from '../../lib/save'
import { useReadOnly } from '../../lib/session'
import { type DocumentStyleInput, moneyApi } from '../api'
import { contrastHint, contrastWithWhite, EXAMPLE_ACCENT, MIN_CONTRAST } from '../lib/contrast'
import type { Design, DocumentStyleSettings } from '../types'
import DocumentPreview from './DocumentPreview'

// The time of the last change is shown in the app's own time zone, as the date in the top bar is.
const APP_ZONE = 'America/New_York'
const ACCENT_MESSAGE = `Choose a color with a contrast of at least 4.5 to 1 against white, such as ${EXAMPLE_ACCENT}.`
const DESIGNS: { value: Design; label: string }[] = [
  { value: 'classic', label: 'Classic' },
  { value: 'bold', label: 'Bold' },
  { value: 'minimal', label: 'Minimal' },
]

/** How quotes and invoices look, on the Settings page: the design, the accent color and the logo, with a sample
 * invoice that changes before saving. It has its own Save, apart from the company details. */
export default function DocumentsPanel() {
  const { data } = useQuery({ queryKey: ['document-style'], queryFn: moneyApi.documentStyle })
  const [saved, setSaved] = useState(false)
  const readOnly = useReadOnly()
  if (!data) return null
  return (
    <section className="panel" aria-labelledby="documents-h">
      <h2 className="ph" id="documents-h">
        Documents
      </h2>
      {readOnly ? (
        <DocumentsDetails style={data} />
      ) : (
        // A new version draws a new form, filled from the saved style.
        <DocumentsForm key={data.version} style={data} saved={saved} onSaved={() => setSaved(true)} />
      )}
    </section>
  )
}

function DocumentsForm({
  style,
  saved,
  onSaved,
}: {
  style: DocumentStyleSettings
  saved: boolean
  onSaved: () => void
}) {
  const { record, formKey, save, conflict } = useSave(style, onSaved)
  const form = useRef<HTMLFormElement>(null)
  const current = record ?? style
  return (
    <>
      {conflict && <ConflictMessage conflict={conflict} submit={() => form.current?.requestSubmit()} />}
      <Fields
        key={formKey}
        formRef={form}
        style={current}
        saved={saved && current === style}
        save={(input) => save((version) => moneyApi.updateDocumentStyle(input, version))}
      />
    </>
  )
}

/** The chosen design, accent color and logo, with the sample, for a read-only person, who can't change them. */
function DocumentsDetails({ style }: { style: DocumentStyleSettings }) {
  const { data: sample } = useQuery({ queryKey: ['document-sample'], queryFn: moneyApi.sampleDocument })
  const design = DESIGNS.find((d) => d.value === style.design)?.label
  return (
    <div className="documents">
      <div className="documents-form">
        <dl className="details">
          <Detail label="Design">{design}</Detail>
          <Detail label="Accent color">
            <span className="mono">{style.accent}</span>
          </Detail>
          <Detail label="Logo">{style.has_logo ? 'Logo uploaded' : 'No logo'}</Detail>
        </dl>
        <p className="settings-changed">
          Last changed by {style.changed_by} on {formatDateTime(style.changed_at, APP_ZONE)}
        </p>
      </div>
      <div className="documents-sample">
        {sample && (
          <DocumentPreview
            document={{ ...sample, style: { design: style.design, accent: style.accent, logo: style.logo } }}
          />
        )}
      </div>
    </div>
  )
}

/** The logo as the form holds it: kept as saved, taken off, or a file just picked, not saved yet. */
type LogoChoice = { kind: 'kept' } | { kind: 'removed' } | { kind: 'picked'; file: File; url: string }

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    // A data URL is "data:image/png;base64,...": the part after the comma is the file.
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function Fields({
  style,
  saved,
  save,
  formRef,
}: {
  style: DocumentStyleSettings
  saved: boolean
  save: (input: DocumentStyleInput) => Promise<unknown>
  formRef: RefObject<HTMLFormElement | null>
}) {
  const { data: sample } = useQuery({ queryKey: ['document-sample'], queryFn: moneyApi.sampleDocument })
  const [design, setDesign] = useState<Design>(style.design)
  const [accent, setAccent] = useState(style.accent)
  const [logo, setLogo] = useState<LogoChoice>({ kind: 'kept' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  // "Saved." goes away once a field is changed again.
  const [edited, setEdited] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const pickedUrl = logo.kind === 'picked' ? logo.url : null
  useEffect(() => () => (pickedUrl ? URL.revokeObjectURL(pickedUrl) : undefined), [pickedUrl])

  const changed = () => setEdited(true)
  const accentOk = (contrastWithWhite(accent) ?? 0) >= MIN_CONTRAST

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLogo({ kind: 'picked', file, url: URL.createObjectURL(file) })
    setErrors(({ logo: _gone, ...rest }) => rest)
    changed()
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!accentOk) return setErrors({ accent: ACCENT_MESSAGE })
    setErrors({})
    setBusy(true)
    try {
      const input: DocumentStyleInput = { design, accent }
      if (logo.kind === 'removed') input.logo = null
      if (logo.kind === 'picked') input.logo = await readBase64(logo.file)
      await save(input)
    } catch (err) {
      setErrors(errorsFrom(err))
    } finally {
      setBusy(false)
    }
  }

  const hasLogo = logo.kind === 'picked' || (logo.kind === 'kept' && style.has_logo)
  // The sample shows the unsaved choices. A picked or removed logo is shown as it would be, before saving.
  const previewLogo = logo.kind === 'kept' ? undefined : pickedUrl
  return (
    <div className="documents">
      <form ref={formRef} className="form documents-form" onSubmit={submit} noValidate>
        {errors.form && <p className="form-error">{errors.form}</p>}
        <fieldset className="designs wide">
          <legend>Design</legend>
          {DESIGNS.map(({ value, label }) => (
            <label key={value} className={`design${design === value ? ' on' : ''}`}>
              <input
                type="radio"
                name="design"
                value={value}
                checked={design === value}
                onChange={() => {
                  setDesign(value)
                  changed()
                }}
              />
              <span className={`thumb thumb-${value}`} style={{ '--thumb-accent': accent } as CSSProperties} />
              {label}
            </label>
          ))}
        </fieldset>
        <Field
          id="documents-accent"
          label="Accent color"
          required
          error={errors.accent}
          hint={<span data-testid="contrast-hint">{contrastHint(accent)}</span>}
        >
          <div className="accent-row">
            <input
              type="color"
              aria-label="Pick the accent color"
              value={contrastWithWhite(accent) === null ? EXAMPLE_ACCENT : accent}
              onChange={(e) => {
                setAccent(e.target.value.toUpperCase())
                changed()
              }}
            />
            <input
              id="documents-accent"
              className="mono"
              value={accent}
              onChange={(e) => {
                setAccent(e.target.value.trim())
                changed()
              }}
              {...invalid('documents-accent', errors.accent)}
            />
          </div>
        </Field>
        <Field id="documents-logo" label="Logo" error={errors.logo} wide hint="A PNG or JPEG file of up to 1 MB.">
          <div className="logo-row">
            <input
              ref={fileInput}
              id="documents-logo"
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={pick}
              {...invalid('documents-logo', errors.logo)}
            />
            <button type="button" className="btn small" onClick={() => fileInput.current?.click()}>
              Upload a logo
            </button>
            {hasLogo && (
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  setLogo({ kind: 'removed' })
                  if (fileInput.current) fileInput.current.value = ''
                  changed()
                }}
              >
                Remove
              </button>
            )}
            <span className="sub">
              {logo.kind === 'picked' ? logo.file.name : hasLogo ? 'Logo uploaded' : 'No logo'}
            </span>
          </div>
        </Field>
        <div className="span settings-actions">
          <button type="submit" className="btn primary" disabled={busy}>
            Save
          </button>
          <span className="settings-saved" role="status">
            {saved && !edited && 'Saved.'}
          </span>
          <span className="settings-changed">
            Last changed by {style.changed_by} on {formatDateTime(style.changed_at, APP_ZONE)}
          </span>
        </div>
      </form>
      <div className="documents-sample">
        {sample && (
          <DocumentPreview
            document={{ ...sample, style: { design, accent: accentOk ? accent : style.accent, logo: style.logo } }}
            logoUrl={previewLogo}
          />
        )}
      </div>
    </div>
  )
}
