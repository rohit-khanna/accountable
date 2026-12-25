import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useNavigate, useParams } from 'react-router'
import { get } from '../../../api'
import { errorsFrom } from '../../../components/FormDialog'
import PageTitle from '../../../components/PageTitle'
import { useRefresh } from '../../../lib/save'
import { useReadOnly } from '../../../lib/session'
import { api } from '../api'
import LivePreview from '../components/LivePreview'
import { useDraft } from '../components/useDraft'
import { defaultValidUntil, todayIn } from '../dates'
import QuoteForm, { newForm, toInput } from '../forms/QuoteForm'
import { QuoteHeader } from './QuotePage'

const CLOSED_STAGES: Record<string, string> = { won: 'Won', lost: 'Lost' }

/** The deal a new quote is for, from the deals' route. */
interface DealForQuote {
  id: number
  name: string
  stage: string
  time_zone: string
}

function NewQuoteForm({ deal }: { deal: DealForQuote }) {
  const navigate = useNavigate()
  const refresh = useRefresh()
  const draft = useDraft(newForm(defaultValidUntil(todayIn(deal.time_zone))), 'Your new quote will be lost.')
  const { form, setForm, errors, setErrors, markSaved, leaveDialog, products } = draft
  const onErrors = useCallback((found: Record<string, string>) => setErrors(found), [setErrors])
  const { input, errors: found } = toInput(form)
  const previewBody = Object.keys(found).length
    ? null
    : { deal_id: deal.id, valid_until: input.valid_until || null, note: input.note, lines: input.lines }

  /** The first save makes the quote, with its number, and opens its own page. */
  async function save() {
    if (Object.keys(found).length) {
      setErrors(found)
      return
    }
    try {
      const created = await api.createQuote(deal.id, input)
      markSaved()
      await refresh()
      navigate(`/quotes/${created.id}`, { replace: true })
    } catch (e) {
      setErrors(errorsFrom(e))
    }
  }

  return (
    <>
      <QuoteHeader
        title="New quote"
        actions={
          <div className="actions">
            <button type="button" className="btn primary" onClick={save}>
              Save
            </button>
          </div>
        }
      />
      <p className="sub quote-for">for {deal.name}</p>
      <div className="quote-editor">
        <QuoteForm form={form} onChange={setForm} errors={errors} products={products} />
        <LivePreview body={previewBody} onErrors={onErrors} />
      </div>
      {leaveDialog}
    </>
  )
}

export default function NewQuotePage() {
  const dealId = Number(useParams().id)
  const readOnly = useReadOnly()
  const { data: deal, isFetching } = useQuery({
    queryKey: ['deals', dealId],
    queryFn: () => get<DealForQuote>(`/deals/${dealId}`),
  })
  if (readOnly)
    return (
      <div className="panel empty">
        <strong>This account is read-only.</strong>
      </div>
    )
  if (!deal)
    return (
      <>
        <div className="page-h">
          <PageTitle fetching={isFetching}>New quote</PageTitle>
        </div>
        <p className="loading">Loading...</p>
      </>
    )
  if (CLOSED_STAGES[deal.stage])
    return (
      <div className="panel empty">
        <strong>
          {deal.name} is {CLOSED_STAGES[deal.stage]}, so it can't have a new quote.
        </strong>
      </div>
    )
  return <NewQuoteForm deal={deal} />
}
