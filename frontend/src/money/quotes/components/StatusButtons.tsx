import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { ApiError } from '../../../api'
import ConfirmDialog from '../../../components/ConfirmDialog'
import { money } from '../../../lib/format'
import { useRefresh } from '../../../lib/save'
import { useReadOnly } from '../../../lib/session'
import { api, downloadPdf, type StatusAction } from '../api'
import type { Quote, QuoteDetail } from '../types'
import CopyDialog, { useCopy } from './CopyDialog'

const CENTS_PER_DOLLAR = 100
const CLOSED_STAGES = ['won', 'lost']

/** Which status changes each shown status allows. */
const ACTIONS: Record<string, StatusAction[]> = {
  draft: ['send', 'decline'],
  sent: ['accept', 'decline'],
  expired: ['decline'],
  accepted: [],
  declined: [],
}

const LABELS: Record<StatusAction, string> = { send: 'Mark sent', accept: 'Mark accepted', decline: 'Mark declined' }

function confirmText(quote: Quote, action: StatusAction) {
  if (action === 'send')
    return { title: `Mark ${quote.number} sent?`, description: "It can't be changed after this.", label: 'Mark sent' }
  if (action === 'decline')
    return { title: `Mark ${quote.number} declined?`, description: "This can't be undone.", label: 'Mark declined' }
  // The deal's value is the subtotal rounded up to the next whole dollar, as the backend works it out.
  const value = money(Math.ceil(quote.subtotal_cents / CENTS_PER_DOLLAR))
  return {
    title: `Accept ${quote.number}?`,
    description: `${quote.deal_name} moves to Won with a value of ${value}, and its other open quotes are declined.`,
    label: 'Accept',
  }
}

/** The buttons a quote's status allows, after any of the page's own, such as Save. Each status change asks first.
 * "Mark sent" waits until the form's changes are saved, since it sends the saved quote. */
export default function StatusButtons({
  quote,
  before,
  dirty = false,
}: {
  quote: Quote
  before?: ReactNode
  dirty?: boolean
}) {
  const refresh = useRefresh()
  const client = useQueryClient()
  const copy = useCopy(quote)
  // A read-only person gets only Download PDF (see docs/specs/quotes.md).
  const readOnly = useReadOnly()
  const actions = readOnly ? [] : ACTIONS[quote.shown_status]
  const [asking, setAsking] = useState<StatusAction | null>(null)
  const [copying, setCopying] = useState(false)
  const [latest, setLatest] = useState<QuoteDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function change(action: StatusAction) {
    try {
      await api.changeStatus(quote.id, action, quote.version)
    } catch (e) {
      if (!(e instanceof ApiError && e.latest)) throw e
      // The page keeps the quote as it was opened, until "Load the latest" is clicked.
      setLatest(e.latest as QuoteDetail)
      setAsking(null)
      return
    }
    setAsking(null)
    await refresh()
  }

  async function startCopy() {
    setError(null)
    if (CLOSED_STAGES.includes(quote.deal_stage)) {
      setCopying(true)
      return
    }
    try {
      await copy()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function download() {
    setError(null)
    try {
      await downloadPdf(quote.id, quote.number)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const text = asking && confirmText(quote, asking)
  return (
    <>
      <div className="actions">
        {before}
        {actions.map((action) => (
          <button
            key={action}
            type="button"
            className={`btn${action === 'accept' ? ' primary' : ''}`}
            disabled={action === 'send' && dirty}
            title={action === 'send' && dirty ? 'Save your changes first.' : undefined}
            onClick={() => setAsking(action)}
          >
            {LABELS[action]}
          </button>
        ))}
        {!readOnly && (
          <button type="button" className="btn" onClick={startCopy}>
            Copy
          </button>
        )}
        <button type="button" className="btn" onClick={download}>
          Download PDF
        </button>
      </div>
      {error && (
        <p className="form-error status-error" role="alert">
          {error}
        </p>
      )}
      {latest && (
        <div className="conflict status-error" role="alert">
          <p>This record has changed since you opened it.</p>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              client.setQueryData(['quotes', quote.id], latest)
              setLatest(null)
            }}
          >
            Load the latest
          </button>
        </div>
      )}
      {text && asking && (
        <ConfirmDialog
          open
          title={text.title}
          description={text.description}
          confirmLabel={text.label}
          onConfirm={() => change(asking)}
          onCancel={() => setAsking(null)}
        />
      )}
      {copying && <CopyDialog quote={quote} onClose={() => setCopying(false)} />}
    </>
  )
}
