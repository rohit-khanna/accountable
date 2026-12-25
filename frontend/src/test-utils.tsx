import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import App from './App'
import type { CompanySettings } from './company/types'
import type { Contact, Dashboard, Deal, DealDetail, Entry, Organization } from './crm/types'
import type { Product } from './products/types'

const ZONE = 'America/New_York'
export const ADDED_BY = 'sam.taylor@acme.com'

export function makeOrganization(fields: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: 'Acme',
    website: 'acme.com',
    industry: 'Retail',
    notes: null,
    time_zone: ZONE,
    type: 'customer',
    contact_count: 1,
    open_deal_count: 1,
    created_at: '2026-01-05T15:00:00',
    added_by: ADDED_BY,
    version: 3,
    ...fields,
  }
}

export function makeContact(fields: Partial<Contact> = {}): Contact {
  return {
    id: 5,
    name: 'Jane Doe',
    email: 'jane@acme.com',
    phone: '+1 555 0100',
    job_title: 'Buyer',
    organization_id: 1,
    organization_name: 'Acme',
    status: 'qualified',
    time_zone: ZONE,
    created_at: '2026-01-05T15:00:00',
    added_by: ADDED_BY,
    version: 3,
    ...fields,
  }
}

export function makeDeal(fields: Partial<Deal> = {}): Deal {
  return {
    id: 10,
    name: 'Acme renewal',
    organization_id: 1,
    organization_name: 'Acme',
    time_zone: ZONE,
    stage: 'proposal',
    value: 12000,
    probability: 50,
    expected_revenue: 6000,
    planned_close_date: '2026-12-20',
    actual_close_date: null,
    main_contact_id: 5,
    main_contact_name: 'Jane Doe',
    main_contact_job_title: 'Buyer',
    main_contact_organization_id: 1,
    reopened_from_id: null,
    reopened_from_name: null,
    position: 0,
    furthest_stage: 'proposal',
    late: false,
    days_in_stage: 4,
    days_to_close: null,
    last_activity: null,
    next_follow_up: null,
    stage_changed_at: '2026-12-09T15:00:00',
    created_at: '2026-11-01T15:00:00',
    added_by: ADDED_BY,
    version: 3,
    ...fields,
  }
}

export function makeEntry(fields: Partial<Entry> = {}): Entry {
  return {
    id: 100,
    kind: 'call',
    description: 'Called about the budget',
    happened_at: '2026-12-09T15:00:00Z',
    follow_up_date: null,
    done: false,
    follow_up_state: null,
    editable: true,
    contact_id: 5,
    contact_name: 'Jane Doe',
    deal_id: null,
    deal_name: null,
    time_zone: ZONE,
    added_by: ADDED_BY,
    version: 3,
    ...fields,
  }
}

export function makeDealDetail(fields: Partial<DealDetail> = {}): DealDetail {
  return { ...makeDeal(), timeline: [], ...fields }
}

export function makeDashboard(fields: Partial<Dashboard> = {}): Dashboard {
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}`,
    revenue: (i + 1) * 1000,
    lost_value: (i % 2) * 500,
    won: i % 3,
    lost: i % 2,
  }))
  return {
    today: '2026-12-13',
    time_zone: ZONE,
    open_value: 50000,
    open_count: 4,
    open_expected: 21000,
    won_this_month: { revenue: 12000, count: 2 },
    won_last_month: { revenue: 11000, count: 1 },
    months,
    revenue_total: 78000,
    lost_value_total: 3000,
    won_total: 12,
    lost_total: 6,
    best_month: '2026-12',
    funnel: [
      { stage: 'new', count: 1, value: 100000 },
      { stage: 'qualified', count: 8, value: 80000 },
      { stage: 'proposal', count: 5, value: 0 }, // deals with no value yet: a row with no bar
      { stage: 'negotiation', count: 0, value: 0 },
    ],
    overdue: [],
    upcoming: [],
    recent: [],
    ...fields,
  }
}

const media = new Set<() => void>()

/** Gives the window a width, for the hooks in lib/narrow.ts. Use it inside `act` to change the width of a drawn page. */
export function setWidth(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width <= Number(query.match(/max-width: ([\d.]+)px/)?.[1] ?? 0),
    addEventListener: (_type: string, listener: () => void) => media.add(listener),
    removeEventListener: (_type: string, listener: () => void) => media.delete(listener),
  }))
  for (const listener of media) listener()
}

/** A reply other than 200, such as a refused save. */
export class Reply {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {}
}

/** The backend's answer to an edit on a record that someone else has changed. */
export const hasChanged = (latest: unknown) =>
  new Reply(409, { detail: 'This record has changed since you opened it.', field: null, latest })

export const refuse = (detail: string, field: string | null = null) => new Reply(400, { detail, field })

/** Each route is "METHOD /path": the JSON to send back, a Reply, or a function of the request body. */
export type Routes = Record<string, unknown>

/** The lists every dialog loads, so forms have their choices. */
const LOOKUPS: Routes = {
  'GET /time-zones': { default: ZONE, zones: [{ name: ZONE, label: 'US Eastern' }] },
  'GET /organizations': [makeOrganization()],
  'GET /contacts': [makeContact()],
}

/** Replaces fetch with a fake backend; returns the requests it was sent. */
export function fakeApi(routes: Routes) {
  const all = { ...LOOKUPS, ...routes }
  const calls: { method: string; path: string; body: unknown; headers: Record<string, string> }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const path = url.replace(/^\/api/, '')
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ method, path, body, headers: { ...(init?.headers as Record<string, string>) } })
      const key = `${method} ${path}`
      if (!(key in all)) return Response.json({ detail: `No fake for ${key}` }, { status: 404 })
      const route = all[key]
      const reply = typeof route === 'function' ? await route(body) : route
      if (reply instanceof Reply) return Response.json(reply.body, { status: reply.status })
      return Response.json(reply ?? {})
    }),
  )
  const sent = (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path)
  return { calls, sent }
}

/** Renders the whole app at a path, with a fresh query cache. */
export function renderApp(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const user = userEvent.setup()
  // A data router, as in main.tsx, so pages that ask before they are left work here too.
  const router = createMemoryRouter([{ path: '*', Component: App }], { initialEntries: [path] })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { user, router }
}

export function makeProduct(fields: Partial<Product> = {}): Product {
  return {
    id: 1,
    name: 'Training day',
    description: 'One trainer on site',
    price_cents: 185_000,
    archived: false,
    created_at: '2026-12-01T15:00:00Z',
    added_by: ADDED_BY,
    changed_by: 'nina@acme.com',
    version: 1,
    ...fields,
  }
}

export function makeCompanySettings(fields: Partial<CompanySettings> = {}): CompanySettings {
  return {
    id: 1,
    name: 'Lumen Works Software Inc.',
    address: '200 Summer Street\nBoston, MA 02210',
    email: 'billing@lumenworks.example.com',
    phone: '(617) 555-0142',
    tax_label: 'Sales tax',
    tax_rate_thousandths: 6_250,
    payment_terms_days: 30,
    quote_prefix: 'QT-',
    invoice_prefix: 'INV-',
    created_at: '2026-12-01T15:00:00Z',
    changed_at: '2026-12-10T20:15:00Z',
    added_by: ADDED_BY,
    changed_by: 'nina@acme.com',
    version: 2,
    ...fields,
  }
}
