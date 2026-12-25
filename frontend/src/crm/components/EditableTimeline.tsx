import { useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { useReadOnly } from '../../lib/session'
import { api } from '../api'
import type { Entry } from '../types'
import { ActivityDialog, DeleteDialog } from './RecordDialogs'
import Timeline from './Timeline'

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
  // A read-only person sees the timeline without its buttons, as on an organization's page.
  const readOnlyPerson = useReadOnly()
  if (readOnly || readOnlyPerson) return <Timeline entries={entries} current={current} />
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
