import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PlusIcon } from '../../components/Icons'
import { usePanels } from '../../components/Panels'
import { Detail, NotFound, RecordHeader } from '../../components/RecordPage'
import { formatDate, money } from '../../lib/format'
import { useReadOnly } from '../../lib/session'
import { api } from '../api'
import { LateChip, StageChip } from '../components/Chips'
import { EditableTimeline } from '../components/EditableTimeline'
import { ActivityDialog, DealDialog, DeleteDialog } from '../components/RecordDialogs'
import { isOpen } from '../lib/stages'

export default function DealPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data, isError, isFetching } = useQuery({
    queryKey: ['deal', id],
    queryFn: () => api.deal(id),
    retry: false,
  })
  const [dialog, setDialog] = useState<ReactNode>(null)
  const readOnly = useReadOnly()
  const { dealPanels } = usePanels()
  const close = () => setDialog(null)
  if (isError) return <NotFound what="deal" />
  if (!data) return <p className="loading">Loading...</p>

  return (
    <>
      <RecordHeader
        crumb={
          <Link to="/deals" className="rec">
            Deals
          </Link>
        }
        title={data.name}
        fetching={isFetching}
        onEdit={() => setDialog(<DealDialog deal={data} onClose={close} />)}
        onDelete={() =>
          setDialog(
            <DeleteDialog
              target={{ kind: 'deal', record: data }}
              onClose={close}
              onDeleted={() => navigate('/deals')}
            />,
          )
        }
      >
        <StageChip stage={data.stage} />
        {data.late && <LateChip />}
      </RecordHeader>
      <div className="record-grid">
        <div className="stack">
          <section className="panel">
            <h2 className="ph">Details</h2>
            <dl className="details">
              <Detail label="Organization">
                <Link className="rec" to={`/organizations/${data.organization_id}`}>
                  {data.organization_name}
                </Link>
              </Detail>
              <Detail label="Main contact">
                {data.main_contact_id && (
                  <Link className="rec" to={`/contacts/${data.main_contact_id}`}>
                    {data.main_contact_name}
                  </Link>
                )}
              </Detail>
              <Detail label="Value">
                <span className="mono">{money(data.value)}</span>
              </Detail>
              <Detail label="Probability">
                <span className="mono">{data.probability}%</span>
              </Detail>
              <Detail label="Expected revenue">
                <span className="mono">{money(data.expected_revenue)}</span>
              </Detail>
              <Detail label="Planned close date">
                {data.planned_close_date && (
                  <span className="with-tag">
                    {formatDate(data.planned_close_date, data.time_zone)}
                    {data.late && <LateChip />}
                  </span>
                )}
              </Detail>
              {!isOpen(data.stage) && (
                <Detail label="Actual close date">{formatDate(data.actual_close_date, data.time_zone)}</Detail>
              )}
              {data.reopened_from_id && (
                <Detail label="Reopened from">
                  <Link className="rec" to={`/deals/${data.reopened_from_id}`}>
                    {data.reopened_from_name}
                  </Link>
                </Detail>
              )}
              <Detail label="Added by">{data.added_by}</Detail>
            </dl>
          </section>
          {dealPanels.map((Panel, i) => (
            // The list never changes while the app runs, so its order is a steady key.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <Panel key={i} deal={data} />
          ))}
        </div>
        <section className="panel">
          <div className="ph">
            <h2>Timeline</h2>
            {!readOnly && (
              <button
                type="button"
                className="btn small primary"
                onClick={() =>
                  setDialog(
                    <ActivityDialog
                      target={{ contact_id: null, deal_id: id, time_zone: data.time_zone }}
                      onClose={close}
                    />,
                  )
                }
              >
                <PlusIcon size={14} />
                Log activity
              </button>
            )}
          </div>
          <EditableTimeline entries={data.timeline} current={{ deal_id: id }} setDialog={setDialog} />
        </section>
      </div>
      {dialog}
    </>
  )
}
