import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { ApiError } from '../api'
import type { Tracked } from '../types'

/** After any change, every list and page is loaded again. */
export function useRefresh() {
  const client = useQueryClient()
  return () => client.invalidateQueries()
}

/**
 * Saves a form, for a new record or an edit. An edit sends the version the form opened with. If someone else has
 * changed the record since, the dialog stays open and offers to load the latest or save anyway.
 */
export function useSave<T extends Tracked>(opened: T | undefined, onClose: () => void) {
  const refresh = useRefresh()
  const [record, setRecord] = useState(opened)
  const [latest, setLatest] = useState<T | null>(null)
  const overwriting = useRef(false)

  async function save(send: (version: number | null) => Promise<unknown>) {
    const version = overwriting.current ? null : (record?.version ?? null)
    try {
      await send(version)
    } catch (e) {
      if (!(e instanceof ApiError && e.latest)) throw e
      setLatest(e.latest as T)
      return
    }
    await refresh()
    onClose()
  }

  const conflict = latest
    ? {
        onLoadLatest: () => {
          setRecord(latest)
          setLatest(null)
        },
        onSaveAnyway: (submit: () => void) => {
          // The form calls save while it is being submitted, so this only covers that one save.
          overwriting.current = true
          submit()
          overwriting.current = false
        },
      }
    : undefined
  // A new key makes a new form, which fills its fields from the record again.
  return { record, formKey: record?.version, save, conflict }
}
