import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { api } from '../api'
import type { Entry } from '../types'
import PageTitle from './PageTitle'
import { ActivityDialog, DeleteDialog } from './RecordDialogs'
import Timeline from './Timeline'

/** Header for a record page: name, key details and Edit and Delete. */
export function RecordHeader({
  crumb,
  title,
  fetching,
  children,
  onEdit,
  onDelete,
}: {
  crumb: ReactNode
  title: string
  fetching: boolean
  children?: ReactNode
  onEdit: () => void
  onDelete: () => void
}) {
  return (
    <div className="page-h">
      <div>
        <div className="crumb">{crumb}</div>
        <PageTitle className="record-title" fetching={fetching}>
          {title}
          {children}
        </PageTitle>
      </div>
      <div className="actions">
        <button type="button" className="btn" onClick={onEdit} aria-label={`Edit ${title}`}>
          Edit
        </button>
        <button type="button" className="btn danger" onClick={onDelete} aria-label={`Delete ${title}`}>
          Delete
        </button>
      </div>
    </div>
  )
}

/** A timeline where logged activities can be edited, deleted and marked done. */
export function EditableTimeline({
  entries,
  current,
  setDialog,
  readOnly,
}: {
  entries: Entry[]
  current?: { contact_id?: number; deal_id?: number }
  setDialog: (node: ReactNode) => void
  readOnly?: boolean
}) {
  const client = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const close = () => setDialog(null)
  if (readOnly) return <Timeline entries={entries} current={current} />
  return (
    <>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Timeline
        entries={entries}
        current={current}
        onEdit={(e) =>
          setDialog(
            <ActivityDialog
              target={{ contact_id: e.contact_id, deal_id: e.deal_id, time_zone: e.time_zone }}
              activity={e}
              onClose={close}
            />,
          )
        }
        onDelete={(e) => setDialog(<DeleteDialog target={{ kind: 'activity', record: e }} onClose={close} />)}
        onToggleDone={async (e, done) => {
          setError(null)
          try {
            await api.markDone(e.id, done)
          } catch (err) {
            setError((err as Error).message)
            throw err
          } finally {
            await client.invalidateQueries()
          }
        }}
      />
    </>
  )
}

export function Detail({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'notes' : undefined}>
      <dt>{label}</dt>
      <dd>{children || <span className="none">Not set</span>}</dd>
    </div>
  )
}

export function NotFound({ what }: { what: string }) {
  return (
    <div className="panel empty">
      <strong>This {what} doesn't exist</strong>
      It may have been deleted.
    </div>
  )
}
