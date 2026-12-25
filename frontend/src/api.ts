import { accessToken, signOut } from './lib/session'
import type { SearchResults, Tracked, Zone } from './types'

export class ApiError extends Error {
  status: number
  field: string | null
  errors: Record<string, string>
  /** The record as it is now, when an edit was refused because someone else has changed it. */
  latest: Tracked | null

  constructor(
    status: number,
    detail: string,
    field: string | null,
    errors?: Record<string, string>,
    latest: Tracked | null = null,
  ) {
    super(detail)
    this.status = status
    this.field = field
    this.errors = errors ?? (field ? { [field]: detail } : {})
    this.latest = latest
  }
}

const UNAUTHORIZED = 401

export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Authorization: `Bearer ${await accessToken()}` }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    // The sign-in is no longer valid, so go back to the sign-in screen.
    if (response.status === UNAUTHORIZED) await signOut()
    throw new ApiError(
      response.status,
      data.detail ?? 'Something went wrong. Please try again.',
      data.field ?? null,
      data.errors,
      data.latest,
    )
  }
  return data as T
}

export const get = <T>(path: string) => request<T>('GET', path)

/** A file from the API, such as a PDF or the logo, fetched with the sign-in token. */
export async function download(path: string): Promise<Blob> {
  const response = await fetch(`/api${path}`, { headers: { Authorization: `Bearer ${await accessToken()}` } })
  if (!response.ok) {
    if (response.status === UNAUTHORIZED) await signOut()
    const data = await response.json().catch(() => ({}))
    throw new ApiError(response.status, data.detail ?? 'Something went wrong. Please try again.', null)
  }
  return response.blob()
}

/** Save a file to the person's computer under a name. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

/** An edit carries the version the form opened with, or null to save over someone else's change. */
export const edit = <T>(path: string, body: object, version: number | null) =>
  request<T>('PUT', path, { ...body, version })

export const api = {
  timeZones: () => get<{ default: string; zones: Zone[] }>('/time-zones'),
  search: (text: string) => get<SearchResults>(`/search?q=${encodeURIComponent(text)}`),
}
