import type { ReactNode } from 'react'
import { useReadOnly } from '../lib/session'
import PageTitle from './PageTitle'

/** The header's buttons: Edit and Delete, or buttons of the page's own, such as Archive and Restore. */
type HeaderButtons =
  | { onEdit: () => void; onDelete: () => void; actions?: never }
  | { actions: ReactNode; onEdit?: never; onDelete?: never }

/** Header for a record page: name, key details and its buttons. */
export function RecordHeader(
  props: { crumb: ReactNode; title: string; fetching: boolean; children?: ReactNode } & HeaderButtons,
) {
  const { crumb, title, fetching, children } = props
  const readOnly = useReadOnly()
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
        {props.actions ??
          // A read-only person gets no Edit or Delete. Pages with their own buttons hide them themselves.
          (!readOnly && (
            <>
              <button type="button" className="btn" onClick={props.onEdit} aria-label={`Edit ${title}`}>
                Edit
              </button>
              <button type="button" className="btn danger" onClick={props.onDelete} aria-label={`Delete ${title}`}>
                Delete
              </button>
            </>
          ))}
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
