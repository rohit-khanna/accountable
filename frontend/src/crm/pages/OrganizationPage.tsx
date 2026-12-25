import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PlusIcon } from '../../components/Icons'
import { usePanels } from '../../components/Panels'
import { Detail, NotFound, RecordHeader } from '../../components/RecordPage'
import { money } from '../../lib/format'
import { useReadOnly } from '../../lib/session'
import { api } from '../api'
import { LateChip, StageChip, StatusChip } from '../components/Chips'
import { EditableTimeline } from '../components/EditableTimeline'
import { ContactDialog, DealDialog, DeleteDialog, OrganizationDialog, useLookups } from '../components/RecordDialogs'
import { canHaveDeals, typeLabel } from '../lib/organizations'

export default function OrganizationPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data, isError, isFetching } = useQuery({
    queryKey: ['organization', id],
    queryFn: () => api.organization(id),
    retry: false,
  })
  const { zones } = useLookups()
  const [dialog, setDialog] = useState<ReactNode>(null)
  const readOnly = useReadOnly()
  const { organizationPanels } = usePanels()
  const close = () => setDialog(null)
  if (isError) return <NotFound what="organization" />
  if (!data) return <p className="loading">Loading...</p>

  return (
    <>
      <RecordHeader
        crumb={
          <Link to="/organizations" className="rec">
            Organizations
          </Link>
        }
        title={data.name}
        fetching={isFetching}
        onEdit={() => setDialog(<OrganizationDialog organization={data} onClose={close} />)}
        onDelete={() =>
          setDialog(
            <DeleteDialog
              target={{ kind: 'organization', record: data }}
              onClose={close}
              onDeleted={() => navigate('/organizations')}
            />,
          )
        }
      />
      <div className="record-grid">
        <div className="stack">
          <section className="panel">
            <h2 className="ph">Details</h2>
            <dl className="details">
              <Detail label="Type">{typeLabel(data.type)}</Detail>
              <Detail label="Website">{data.website}</Detail>
              <Detail label="Industry">{data.industry}</Detail>
              <Detail label="Time zone">{zones.find((z) => z.name === data.time_zone)?.label ?? data.time_zone}</Detail>
              <Detail label="Added by">{data.added_by}</Detail>
              <Detail label="Notes" wide>
                {data.notes}
              </Detail>
            </dl>
          </section>
          <section className="panel">
            <div className="ph">
              <h2>Contacts</h2>
              {!readOnly && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setDialog(<ContactDialog organizationId={id} onClose={close} />)}
                >
                  <PlusIcon size={14} />
                  Add contact
                </button>
              )}
            </div>
            {data.contacts.length === 0 ? (
              <p className="fu-none">No contacts yet.</p>
            ) : (
              <ul className="list" aria-label="Contacts">
                {data.contacts.map((c) => (
                  <li key={c.id}>
                    <span>
                      <Link className="rec" to={`/contacts/${c.id}`}>
                        {c.name}
                      </Link>{' '}
                      <span className="muted">{c.job_title}</span>
                    </span>
                    <StatusChip status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {canHaveDeals(data) && (
            <section className="panel">
              <div className="ph">
                <h2>Deals</h2>
                {!readOnly && (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => setDialog(<DealDialog organizationId={id} onClose={close} />)}
                  >
                    <PlusIcon size={14} />
                    Add deal
                  </button>
                )}
              </div>
              {data.deals.length === 0 ? (
                <p className="fu-none">No deals yet.</p>
              ) : (
                <ul className="list" aria-label="Deals">
                  {data.deals.map((d) => (
                    <li key={d.id}>
                      <Link className="rec" to={`/deals/${d.id}`}>
                        {d.name}
                      </Link>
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
          )}
          {organizationPanels.map((Panel, i) => (
            // The list never changes while the app runs, so its order is a steady key.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <Panel key={i} organization={data} />
          ))}
        </div>
        <section className="panel">
          <h2 className="ph">Timeline</h2>
          <EditableTimeline entries={data.timeline} setDialog={setDialog} readOnly />
        </section>
      </div>
      {dialog}
    </>
  )
}
