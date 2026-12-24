import * as Dialog from '@radix-ui/react-dialog'
import { type ReactNode, useEffect, useRef, useState } from 'react'

/** Set when someone else has changed the record since the form was opened. */
export interface Conflict {
  onLoadLatest: () => void
  onSaveAnyway: (submit: () => void) => void
}

interface Props {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  conflict?: Conflict
}

/** The warning before saving over someone else's change. `submit` sends the form again. */
export function ConflictMessage({ conflict, submit }: { conflict: Conflict; submit: () => void }) {
  return (
    <div className="conflict" role="alert">
      <p>This record has changed since you opened it.</p>
      <button type="button" className="btn small" onClick={conflict.onLoadLatest}>
        Load the latest
      </button>
      <button type="button" className="btn small" onClick={() => conflict.onSaveAnyway(submit)}>
        Save anyway
      </button>
    </div>
  )
}

/** When a dialog opened from code goes away, put focus back where it was. */
export function useReturnFocus() {
  const [opener] = useState(() => document.activeElement as HTMLElement | null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      // Wait a moment: React may mount it again at once in development.
      setTimeout(() => !mounted.current && opener?.isConnected && opener.focus(), 0)
    }
  }, [opener])
}

/** A dialog that holds one of the forms. */
export default function FormDialog({ open, title, onClose, children, conflict }: Props) {
  useReturnFocus()
  const body = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog" aria-describedby={undefined}>
          <Dialog.Title>{title}</Dialog.Title>
          {conflict && (
            <ConflictMessage conflict={conflict} submit={() => body.current?.querySelector('form')?.requestSubmit()} />
          )}
          <div ref={body} style={{ marginTop: 14 }}>
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A labelled form field with its error beside it. */
export function Field({
  id,
  label,
  required,
  error,
  wide,
  children,
  hint,
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  wide?: boolean
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className={`field${wide ? ' wide' : ''}`}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="req" aria-hidden="true">
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {children}
      {error && (
        <span className="error" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
      {hint}
    </div>
  )
}

export function FormButtons({
  onCancel,
  busy,
  label = 'Save',
}: {
  onCancel: () => void
  busy?: boolean
  label?: string
}) {
  return (
    <div className="dialog-actions span">
      <button type="button" className="btn" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn primary" disabled={busy}>
        {label}
      </button>
    </div>
  )
}

/** Field errors from a failed save; a message with no field goes under "form". */
export function errorsFrom(error: unknown): Record<string, string> {
  const e = error as { errors?: Record<string, string>; message?: string }
  if (e.errors && Object.keys(e.errors).length) return e.errors
  return { form: e.message ?? 'Something went wrong. Please try again.' }
}

/** Props for an input that may have an error beside it. */
export function invalid(id: string, error?: string) {
  return error ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` } : {}
}
