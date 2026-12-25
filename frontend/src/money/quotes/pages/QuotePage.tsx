import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../../../api'
import { ConflictMessage, errorsFrom } from '../../../components/FormDialog'
import PageTitle from '../../../components/PageTitle'
import { NotFound } from '../../../components/RecordPage'
import { useRefresh } from '../../../lib/save'
import { useReadOnly } from '../../../lib/session'
import { MoneyStatusChip } from '../../components/Chips'
import { api } from '../api'
import FitDocument from '../components/FitDocument'
import LivePreview from '../components/LivePreview'
import StatusButtons from '../components/StatusButtons'
import { useDraft } from '../components/useDraft'
import { byOn } from '../dates'
import QuoteForm, { formFromQuote, toInput } from '../forms/QuoteForm'
import type { Quote, QuoteDetail } from '../types'

/** The number, the status chip, the deal and its organization, and the buttons. */
export function QuoteHeader({
  quote,
  title,
  actions,
  fetching = false,
}: {
  quote?: Quote
  title: string
  actions: ReactNode
  fetching?: boolean
}) {
  return (
    <div className="page-h quote-h">
      <div>
        <PageTitle className="record-title" fetching={fetching}>
          <span className={quote ? 'mono' : undefined}>{title}</span>
          {quote && <MoneyStatusChip status={quote.shown_status} />}
        </PageTitle>
        {quote && (
          <div className="sub">
            for{' '}
            <Link className="rec" to={`/deals/${quote.deal_id}`}>
              {quote.deal_name}
            </Link>{' '}
            at{' '}
            <Link className="rec" to={`/organizations/${quote.organization_id}`}>
              {quote.organization_name}
            </Link>
          </div>
        )}
      </div>
      {actions}
    </div>
  )
}

function DraftQuote({ quote, fetching }: { quote: QuoteDetail; fetching: boolean }) {
  const client = useQueryClient()
  const refresh = useRefresh()
  const draft = useDraft(formFromQuote(quote), `Your changes to ${quote.number} will be lost.`)
  const { form, setForm, errors, setErrors, dirty, markSaved, leaveDialog, products } = draft
  const [latest, setLatest] = useState<QuoteDetail | null>(null)
  const overwriting = useRef(false)
  const onErrors = useCallback((found: Record<string, string>) => setErrors(found), [setErrors])
  const { input, errors: found } = toInput(form)
  const previewBody = Object.keys(found).length
    ? null
    : { quote_id: quote.id, valid_until: input.valid_until || null, note: input.note, lines: input.lines }

  async function save() {
    if (Object.keys(found).length) {
      setErrors(found)
      return
    }
    try {
      const saved = await api.updateQuote(quote.id, input, overwriting.current ? null : quote.version)
      markSaved()
      // A new version draws a new form, with the saved lines and their ids.
      client.setQueryData(['quotes', quote.id], saved)
      await refresh()
    } catch (e) {
      if (e instanceof ApiError && e.latest) setLatest(e.latest as QuoteDetail)
      else setErrors(errorsFrom(e))
    }
  }

  const saveButton = (
    <button type="button" className="btn primary" onClick={save}>
      Save
    </button>
  )
  return (
    <>
      <QuoteHeader
        quote={quote}
        title={quote.number}
        fetching={fetching}
        actions={<StatusButtons quote={quote} before={saveButton} dirty={dirty} />}
      />
      {latest && (
        <ConflictMessage
          conflict={{
            onLoadLatest: () => {
              markSaved()
              client.setQueryData(['quotes', quote.id], latest)
            },
            onSaveAnyway: () => {
              overwriting.current = true
              setLatest(null)
              save().finally(() => {
                overwriting.current = false
              })
            },
          }}
          submit={save}
        />
      )}
      <div className="quote-editor">
        <QuoteForm
          form={form}
          onChange={setForm}
          errors={errors}
          products={products}
          footer={byOn('Created', quote.added_by, quote.created_at, quote.time_zone)}
        />
        <LivePreview body={previewBody} onErrors={onErrors} />
      </div>
      {leaveDialog}
    </>
  )
}

function SentQuote({ quote, fetching }: { quote: QuoteDetail; fetching: boolean }) {
  const decided = quote.shown_status === 'accepted' ? 'Accepted' : 'Declined'
  return (
    <>
      <QuoteHeader quote={quote} title={quote.number} fetching={fetching} actions={<StatusButtons quote={quote} />} />
      <div className="quote-sent">
        <FitDocument document={quote.document} />
        {quote.sent_by && quote.sent_at && (
          <p className="sub">{byOn('Sent', quote.sent_by, quote.sent_at, quote.time_zone)}</p>
        )}
        {quote.decided_by && quote.decided_at && (
          <p className="sub">{byOn(decided, quote.decided_by, quote.decided_at, quote.time_zone)}</p>
        )}
      </div>
    </>
  )
}

export default function QuotePage() {
  const id = Number(useParams().id)
  const { data, error, isFetching } = useQuery({ queryKey: ['quotes', id], queryFn: () => api.quote(id) })
  // A read-only person sees a draft as its document, not as the form.
  const readOnly = useReadOnly()
  if (error instanceof ApiError && error.status === 404) return <NotFound what="quote" />
  if (!data)
    return (
      <>
        <div className="page-h">
          <PageTitle fetching={isFetching}>Quote</PageTitle>
        </div>
        <p className="loading">Loading...</p>
      </>
    )
  return data.shown_status === 'draft' && !readOnly ? (
    <DraftQuote key={data.version} quote={data} fetching={isFetching} />
  ) : (
    <SentQuote quote={data} fetching={isFetching} />
  )
}
