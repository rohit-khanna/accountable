import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PlusIcon } from '../../components/Icons'
import { Detail, NotFound, RecordHeader } from '../../components/RecordPage'
import { money } from '../../lib/format'
import { useReadOnly } from '../../lib/session'
import { api } from '../api'
import { LateChip, StageChip, StatusChip } from '../components/Chips'
import { EditableTimeline } from '../components/EditableTimeline'
import { ActivityDialog, ContactDialog, DealDialog, DeleteDialog } from '../components/RecordDialogs'

export default function ContactPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data, isError, isFetching } = useQuery({
    queryKey: ['contact', id],
    queryFn: () => api.contact(id),
    retry: false,
  })
  const [dialog, setDialog] = useState<ReactNode>(null)
  const readOnly = useReadOnly()
  const close = () => setDialog(null)
  if (isError) return <NotFound what="contact" />
  if (!data) return <p className="loading">Loading...</p>

  return (
    <>
      <RecordHeader
        crumb={
          <Link to="/contacts" className="rec">
            Contacts
          </Link>
        }
        title={data.name}
        fetching={isFetching}
        onEdit={() => setDialog(<ContactDialog contact={data} onClose={close} />)}
        onDelete={() =>
          setDialog(
            <DeleteDialog
              target={{ kind: 'contact', record: data }}
              onClose={close}
              onDeleted={() => navigate('/contacts')}
            />,
          )
        }
      >
        <StatusChip status={data.status} />
      </RecordHeader>
      <div className="record-grid">
        <div className="stack">
          <section className="panel">
            <h2 className="ph">Details</h2>
            <dl className="details">
              <Detail label="Organization">
                {data.organization_id && (
                  <Link className="rec" to={`/organizations/${data.organization_id}`}>
                    {data.organization_name}
                  </Link>
                )}
              </Detail>
              <Detail label="Job title">{data.job_title}</Detail>
              <Detail label="Email">
                {data.email && (
                  <a className="rec" href={`mailto:${data.email}`}>
                    {data.email}
                  </a>
                )}
              </Detail>
              <Detail label="Phone">{data.phone}</Detail>
              <Detail label="Added by">{data.added_by}</Detail>
            </dl>
          </section>
          <section className="panel">
            <div className="ph">
              <h2>Deals as main contact</h2>
              {!readOnly && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() =>
                    setDialog(
                      <DealDialog
                        organizationId={data.organization_id ?? undefined}
                        mainContactId={id}
                        onClose={close}
                      />,
                    )
                  }
                >
                  <PlusIcon size={14} />
                  Add deal
                </button>
              )}
            </div>
            {data.deals.length === 0 ? (
              <p className="fu-none">Not the main contact on any deal.</p>
            ) : (
              <ul className="list" aria-label="Deals">
                {data.deals.map((d) => (
                  <li key={d.id}>
                    <span>
                      <Link className="rec" to={`/deals/${d.id}`}>
                        {d.name}
                      </Link>{' '}
                      <Link className="muted" to={`/organizations/${d.organization_id}`}>
                        {d.organization_name}
                      </Link>
                    </span>
                    <span className="meta-r">
                      {d.late && <LateChip />}
                      <span className="mono">{money(d.value)}</span>
                      <StageChip stage={d.stage} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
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
                      target={{ contact_id: id, deal_id: null, time_zone: data.time_zone }}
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
          <EditableTimeline entries={data.timeline} current={{ contact_id: id }} setDialog={setDialog} />
        </section>
      </div>
      {dialog}
    </>
  )
}
