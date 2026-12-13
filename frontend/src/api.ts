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
  Stage,
  Zone,
} from './types'

export class ApiError extends Error {
  status: number
  field: string | null
  errors: Record<string, string>

  constructor(status: number, detail: string, field: string | null, errors?: Record<string, string>) {
    super(detail)
    this.status = status
    this.field = field
    this.errors = errors ?? (field ? { [field]: detail } : {})
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.detail ?? 'Something went wrong. Please try again.',
      data.field ?? null,
      data.errors,
    )
  }
  return data as T
}

const get = <T>(path: string) => request<T>('GET', path)

export const api = {
  timeZones: () => get<{ default: string; zones: Zone[] }>('/time-zones'),
  dashboard: () => get<Dashboard>('/dashboard'),

  organizations: () => get<Organization[]>('/organizations'),
  organization: (id: number) => get<OrganizationDetail>(`/organizations/${id}`),
  createOrganization: (body: OrganizationInput) => request<Organization>('POST', '/organizations', body),
  updateOrganization: (id: number, body: OrganizationInput) =>
    request<Organization>('PUT', `/organizations/${id}`, body),
  organizationPreview: (id: number) =>
    get<{ contacts: number; deals: number; activities: number }>(`/organizations/${id}/delete-preview`),
  deleteOrganization: (id: number) => request('DELETE', `/organizations/${id}`),

  contacts: () => get<Contact[]>('/contacts'),
  contact: (id: number) => get<ContactDetail>(`/contacts/${id}`),
  createContact: (body: ContactInput) => request<Contact>('POST', '/contacts', body),
  updateContact: (id: number, body: ContactInput) => request<Contact>('PUT', `/contacts/${id}`, body),
  contactPreview: (id: number) => get<{ deals: number; activities: number }>(`/contacts/${id}/delete-preview`),
  deleteContact: (id: number) => request('DELETE', `/contacts/${id}`),

  deals: () => get<Deal[]>('/deals'),
  deal: (id: number) => get<DealDetail>(`/deals/${id}`),
  createDeal: (body: DealInput) => request<Deal>('POST', '/deals', body),
  updateDeal: (id: number, body: DealInput) => request<Deal>('PUT', `/deals/${id}`, body),
  moveDeal: (id: number, stage: Stage, index?: number) =>
    request<Deal>('POST', `/deals/${id}/move`, { stage, index: index ?? null }),
  reopenDeal: (id: number, stage: Stage, values?: DealInput) =>
    request<Deal>('POST', `/deals/${id}/reopen`, { stage, values: values ?? null }),
  dealPreview: (id: number) => get<{ activities: number; reopened: number }>(`/deals/${id}/delete-preview`),
  deleteDeal: (id: number) => request('DELETE', `/deals/${id}`),

  createActivity: (body: ActivityInput) => request<Entry>('POST', '/activities', body),
  updateActivity: (id: number, body: ActivityInput) => request<Entry>('PUT', `/activities/${id}`, body),
  markDone: (id: number, done: boolean) => request<Entry>('POST', `/activities/${id}/done`, { done }),
  deleteActivity: (id: number) => request('DELETE', `/activities/${id}`),
}
