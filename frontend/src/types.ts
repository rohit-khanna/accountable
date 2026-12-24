export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type Kind = 'note' | 'call' | 'email'
export type EntryKind = Kind | 'system'

/** Who added a record, and a version that goes up with each change, so an edit can tell if it is out of date. */
export interface Tracked {
  id: number
  added_by: string
  version: number
}

export interface Organization extends Tracked {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  time_zone: string
  contact_count: number
  open_deal_count: number
  created_at: string
}

export interface Contact extends Tracked {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  organization_name: string | null
  status: Status
  time_zone: string
  created_at: string
}

export interface Deal extends Tracked {
  name: string
  organization_id: number
  organization_name: string
  time_zone: string
  stage: Stage
  value: number
  probability: number
  expected_revenue: number
  planned_close_date: string | null
  actual_close_date: string | null
  main_contact_id: number | null
  main_contact_name: string | null
  main_contact_job_title: string | null
  main_contact_organization_id: number | null
  reopened_from_id: number | null
  reopened_from_name: string | null
  position: number
  furthest_stage: Stage
  late: boolean
  days_in_stage: number | null
  days_to_close: number | null
  last_activity: { kind: Kind; happened_at: string } | null
  next_follow_up: { date: string; description: string; overdue: boolean } | null
  stage_changed_at: string | null
  created_at: string
}

export interface Entry extends Tracked {
  kind: EntryKind
  description: string
  happened_at: string
  follow_up_date: string | null
  done: boolean
  follow_up_state: 'overdue' | 'upcoming' | 'later' | null
  editable: boolean
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  time_zone: string
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[]
  deals: Deal[]
  timeline: Entry[]
}

export interface ContactDetail extends Contact {
  deals: Deal[]
  timeline: Entry[]
}

export interface DealDetail extends Deal {
  timeline: Entry[]
}

export interface MonthFigures {
  month: string
  revenue: number
  lost_value: number
  won: number
  lost: number
}

export interface Dashboard {
  today: string
  time_zone: string
  open_value: number
  open_count: number
  open_expected: number
  won_this_month: { revenue: number; count: number }
  won_last_month: { revenue: number; count: number }
  months: MonthFigures[]
  revenue_total: number
  lost_value_total: number
  won_total: number
  lost_total: number
  best_month: string | null
  /** Open deals by their current stage: New, Qualified, Proposal and Negotiation. */
  funnel: { stage: Stage; count: number; value: number }[]
  overdue: Entry[]
  upcoming: Entry[]
  recent: Entry[]
}

export interface SearchResult {
  id: number
  name: string
  organization_name: string | null
  /** Only deals have one. */
  stage: Stage | null
}

export interface SearchGroup {
  total: number
  results: SearchResult[]
}

export interface SearchResults {
  organizations: SearchGroup
  contacts: SearchGroup
  deals: SearchGroup
}

export interface Zone {
  name: string
  label: string
}

export interface OrganizationInput {
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  time_zone: string
}

export interface ContactInput {
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  organization_id: number | null
  status: Status
}

export interface DealInput {
  name: string
  organization_id: number | null
  stage: Stage
  value: number | null
  probability: number | null
  planned_close_date: string | null
  actual_close_date: string | null
  main_contact_id: number | null
}

export interface ActivityInput {
  kind: Kind
  contact_id: number | null
  deal_id: number | null
  description: string
  happened_at: string
  follow_up_date: string | null
  done: boolean
}
