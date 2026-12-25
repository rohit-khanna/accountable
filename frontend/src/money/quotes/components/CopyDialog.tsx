import * as Dialog from '@radix-ui/react-dialog'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useRefresh } from '../../../lib/save'
import { api } from '../api'
import type { Quote } from '../types'

const stageLabel = (stage: string) => stage.charAt(0).toUpperCase() + stage.slice(1)

/** Makes the copy and opens it. */
export function useCopy(quote: Quote) {
  const navigate = useNavigate()
  const refresh = useRefresh()
  return async (dealId: number | null = null) => {
    const copy = await api.copy(quote.id, dealId)
    await refresh()
    navigate(`/quotes/${copy.id}`)
  }
}

/** Asks which open deal of the same organization a copy goes on, when the quote's own deal is closed, or says
 * there is none. */
export default function CopyDialog({ quote, onClose }: { quote: Quote; onClose: () => void }) {
  const { data } = useQuery({
    queryKey: ['quotes', quote.id, 'copy-targets'],
    queryFn: () => api.copyTargets(quote.id),
  })
  const [picked, setPicked] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const copy = useCopy(quote)
  const deals = data?.deals ?? []
  const chosen = picked ?? deals[0]?.id ?? null

  async function confirm() {
    setError(null)
    try {
      await copy(chosen)
      onClose()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  let description = 'Loading...'
  if (data) {
    description =
      deals.length === 0
        ? `${data.organization_name} has no open deal to copy this quote to.`
        : `${quote.deal_name} is ${stageLabel(quote.deal_stage)}, so the copy goes on another open deal at ${data.organization_name}.`
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog narrow">
          <Dialog.Title>Copy {quote.number}</Dialog.Title>
          <Dialog.Description className="desc">{description}</Dialog.Description>
          {deals.length > 0 && (
            <fieldset className="deal-choices">
              <legend className="sr-only">Open deal</legend>
              {deals.map((deal) => (
                <label key={deal.id} className="deal-choice">
                  <input
                    type="radio"
                    name="copy-deal"
                    checked={chosen === deal.id}
                    onChange={() => setPicked(deal.id)}
                  />
                  {deal.name}
                  <span className="chip neutral">{stageLabel(deal.stage)}</span>
                </label>
              ))}
            </fieldset>
          )}
          {error && <p className="form-error">{error}</p>}
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={onClose}>
              {data && deals.length === 0 ? 'Close' : 'Cancel'}
            </button>
            {deals.length > 0 && (
              <button type="button" className="btn primary" onClick={confirm}>
                Copy
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
