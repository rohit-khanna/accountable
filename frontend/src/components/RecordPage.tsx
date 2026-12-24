import type { ReactNode } from 'react'
import PageTitle from './PageTitle'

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
