import * as Dialog from '@radix-ui/react-dialog'
import { type ReactNode, useState } from 'react'

interface Props {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  danger?: boolean
  /** Why it can't be done. The dialog then shows this instead of the description, and only a Close button. */
  blocked?: string
  onConfirm: () => unknown
  onCancel: () => void
}

/** Asks before something that can't be undone: deletes and reopening. */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  blocked,
  onConfirm,
  onCancel,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog narrow" role="alertdialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description className="desc">{blocked ?? description}</Dialog.Description>
          {error && <p className="form-error">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={onCancel}>
              {blocked ? 'Close' : 'Cancel'}
            </button>
            {!blocked && (
              <button
                type="button"
                className={`btn ${danger ? 'danger' : 'primary'}`}
                onClick={confirm}
                disabled={busy}
              >
                {confirmLabel}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
