import { Link } from 'react-router'
import { formatDate, formatDateTime } from '../../lib/format'
import type { Entry } from '../types'
import { OverdueChip } from './Chips'
import { KindIcon, kindLabel } from './Icons'

interface Props {
  entries: Entry[]
  /** The record whose page this is, so its own name isn't repeated on each entry. */
  current?: { contact_id?: number; deal_id?: number }
  onEdit?: (entry: Entry) => void
  onDelete?: (entry: Entry) => void
  /** A rejected promise unticks or reticks the checkbox. */
  onToggleDone?: (entry: Entry, done: boolean) => unknown
  empty?: string
}

export function EntrySource({ entry }: { entry: Entry }) {
  if (entry.deal_id)
    return (
      <Link className="rec" to={`/deals/${entry.deal_id}`}>
        {entry.deal_name}
      </Link>
    )
  if (entry.contact_id)
    return (
      <Link className="rec" to={`/contacts/${entry.contact_id}`}>
        {entry.contact_name}
      </Link>
    )
  return null
}

/** A timeline, newest first, as the backend sends it. */
export default function Timeline({ entries, current, onEdit, onDelete, onToggleDone, empty }: Props) {
  if (entries.length === 0) return <p className="fu-none">{empty ?? 'Nothing logged yet.'}</p>
  return (
    <ol className="timeline" aria-label="Timeline">
      {entries.map((e) => {
        const fromHere =
          (current?.deal_id !== undefined && e.deal_id === current.deal_id) ||
          (current?.contact_id !== undefined && e.contact_id === current.contact_id)
        return (
          <li key={e.id} className="tl">
            <span className="tl-ic">
              <KindIcon kind={e.kind} />
            </span>
            <div className="tl-b">
              <div className="tl-kind">{kindLabel(e.kind)}</div>
              <div className="tl-t">{e.description}</div>
              <div className="meta">
                {!fromHere && <EntrySource entry={e} />}
                <span>{formatDateTime(e.happened_at, e.time_zone)}</span>
              </div>
              <div className="meta">Added by {e.added_by}</div>
              {e.follow_up_date && (
                <div className="tl-fu">
                  <span>Follow-up {formatDate(e.follow_up_date, e.time_zone)}</span>
                  {e.follow_up_state === 'overdue' && <OverdueChip />}
                  {e.editable && onToggleDone && (
                    <label>
                      <input
                        key={String(e.done)}
                        type="checkbox"
                        defaultChecked={e.done}
                        onChange={(ev) => {
                          const box = ev.currentTarget
                          Promise.resolve(onToggleDone(e, box.checked)).catch(() => {
                            box.checked = !box.checked
                          })
                        }}
                      />
                      Done
                    </label>
                  )}
                </div>
              )}
            </div>
            {e.editable && (onEdit || onDelete) && (
              <div className="tl-actions">
                {onEdit && (
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => onEdit(e)}
                    aria-label={`Edit ${kindLabel(e.kind).toLowerCase()}: ${e.description}`}
                  >
                    Edit
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    className="btn small danger"
                    onClick={() => onDelete(e)}
                    aria-label={`Delete ${kindLabel(e.kind).toLowerCase()}: ${e.description}`}
                  >
                    Delete
                  </button>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
