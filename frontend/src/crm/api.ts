import { edit, get, request, api as sharedApi } from '../api'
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
} from './types'

export const api = {
  ...sharedApi,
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
