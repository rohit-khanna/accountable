import { accessToken, signOut } from './lib/session'
import type {
  ActivityInput,
  Contact,
  ContactDetail,
  ContactInput,
  Dashboard,
  Deal,
  DealDetail,
  DealInput,
  Entry,
  Organization,
  OrganizationDetail,
  OrganizationInput,
  SearchResults,
  Stage,
  Tracked,
  Zone,
} from './types'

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

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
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

const get = <T>(path: string) => request<T>('GET', path)

/** An edit carries the version the form opened with, or null to save over someone else's change. */
const edit = <T>(path: string, body: object, version: number | null) => request<T>('PUT', path, { ...body, version })

export const api = {
  timeZones: () => get<{ default: string; zones: Zone[] }>('/time-zones'),
  dashboard: () => get<Dashboard>('/dashboard'),
  search: (text: string) => get<SearchResults>(`/search?q=${encodeURIComponent(text)}`),

  organizations: () => get<Organization[]>('/organizations'),
  organization: (id: number) => get<OrganizationDetail>(`/organizations/${id}`),
  createOrganization: (body: OrganizationInput) => request<Organization>('POST', '/organizations', body),
  updateOrganization: (id: number, body: OrganizationInput, version: number | null) =>
    edit<Organization>(`/organizations/${id}`, body, version),
  organizationPreview: (id: number) =>
    get<{ contacts: number; deals: number; activities: number }>(`/organizations/${id}/delete-preview`),
  deleteOrganization: (id: number) => request('DELETE', `/organizations/${id}`),

  contacts: () => get<Contact[]>('/contacts'),
  contact: (id: number) => get<ContactDetail>(`/contacts/${id}`),
  createContact: (body: ContactInput) => request<Contact>('POST', '/contacts', body),
  updateContact: (id: number, body: ContactInput, version: number | null) =>
    edit<Contact>(`/contacts/${id}`, body, version),
  contactPreview: (id: number) => get<{ deals: number; activities: number }>(`/contacts/${id}/delete-preview`),
  deleteContact: (id: number) => request('DELETE', `/contacts/${id}`),

  deals: () => get<Deal[]>('/deals'),
  deal: (id: number) => get<DealDetail>(`/deals/${id}`),
  createDeal: (body: DealInput) => request<Deal>('POST', '/deals', body),
  updateDeal: (id: number, body: DealInput, version: number | null) => edit<Deal>(`/deals/${id}`, body, version),
  moveDeal: (id: number, stage: Stage, index?: number) =>
    request<Deal>('POST', `/deals/${id}/move`, { stage, index: index ?? null }),
  reopenDeal: (id: number, stage: Stage, values?: DealInput) =>
    request<Deal>('POST', `/deals/${id}/reopen`, { stage, values: values ?? null }),
  dealPreview: (id: number) => get<{ activities: number; reopened: number }>(`/deals/${id}/delete-preview`),
  deleteDeal: (id: number) => request('DELETE', `/deals/${id}`),

  createActivity: (body: ActivityInput) => request<Entry>('POST', '/activities', body),
  updateActivity: (id: number, body: ActivityInput, version: number | null) =>
    edit<Entry>(`/activities/${id}`, body, version),
  markDone: (id: number, done: boolean) => request<Entry>('POST', `/activities/${id}/done`, { done }),
  deleteActivity: (id: number) => request('DELETE', `/activities/${id}`),
}
