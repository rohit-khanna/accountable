import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { errorsFrom } from '../../../components/FormDialog'
import type { MoneyDocument } from '../../types'
import { api, type PreviewInput } from '../api'
import FitDocument from './FitDocument'

// The preview asks again this long after the last change, so typing a word is one request.
const WAIT_MS = 300

/** The form as JSON once changes have paused, or null while it has errors of its own. */
function useSettled(body: PreviewInput | null): string | null {
  const text = body ? JSON.stringify(body) : null
  const [settled, setSettled] = useState(text)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), WAIT_MS)
    return () => clearTimeout(timer)
  }, [text])
  return settled
}

/** The quote as the customer will see it, from the backend, as the form changes. While a line has an error it keeps
 * showing the last good document, and the errors go to the form. */
export default function LivePreview({
  body,
  onErrors,
}: {
  body: PreviewInput | null
  onErrors: (errors: Record<string, string>) => void
}) {
  const settled = useSettled(body)
  const { data, error } = useQuery({
    queryKey: ['quote-preview', settled],
    queryFn: () => api.preview(JSON.parse(settled ?? '{}')),
    enabled: settled !== null,
    retry: false,
  })
  const [shown, setShown] = useState<MoneyDocument | undefined>(undefined)

  useEffect(() => {
    if (data) {
      setShown(data)
      onErrors({})
    }
  }, [data, onErrors])
  useEffect(() => {
    if (error) onErrors(errorsFrom(error))
  }, [error, onErrors])

  return (
    <div className="quote-preview">
      {shown ? <FitDocument document={shown} /> : <p className="loading">Loading...</p>}
    </div>
  )
}
