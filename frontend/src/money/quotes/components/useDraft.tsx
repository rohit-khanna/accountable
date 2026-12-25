import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import ConfirmDialog from '../../../components/ConfirmDialog'
import { api } from '../api'
import type { DraftForm } from '../forms/QuoteForm'

/** A draft's form, its errors, and asking before the page is left with changes not saved. */
export function useDraft(initial: DraftForm, unsaved: string) {
  const [form, setFormState] = useState(initial)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  // Read by the blocker when a link is followed, so a save that then leaves the page isn't asked about.
  const dirtyNow = useRef(false)
  const blocker = useBlocker(() => dirtyNow.current)
  const { data: products } = useQuery({ queryKey: ['products'], queryFn: api.products })

  const setForm = (changed: DraftForm) => {
    setFormState(changed)
    dirtyNow.current = true
    setDirty(true)
  }
  const markSaved = () => {
    dirtyNow.current = false
    setDirty(false)
  }

  const leaveDialog = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title="Leave without saving?"
      description={unsaved}
      confirmLabel="Leave"
      danger
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  )
  return { form, setForm, errors, setErrors, dirty, markSaved, leaveDialog, products: products ?? [] }
}
