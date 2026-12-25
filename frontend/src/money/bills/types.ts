import type { Tracked } from '../../types'

export type Category = 'software' | 'contractors' | 'travel' | 'office' | 'marketing' | 'other'
export type BillStatus = 'unpaid' | 'overdue' | 'paid'

export interface Bill extends Tracked {
  organization_id: number
  supplier_name: string
  /** The supplier's time zone, which the bill's dates are in. */
  time_zone: string
  number: string
  bill_date: string
  due_date: string
  paid_date: string | null
  amount_cents: number
  tax_cents: number
  total_cents: number
  category: Category
  notes: string | null
  status: BillStatus
  created_at: string
  changed_by: string
}

export interface BillInput {
  organization_id: number
  number: string
  bill_date: string
  due_date: string
  amount_cents: number
  tax_cents: number
  category: Category
  notes: string | null
}

export interface Summed {
  total_cents: number
  count: number
}

export interface BillList {
  bills: Bill[]
  totals: { unpaid: Summed; overdue: Summed; paid_12_months: Summed }
}

/** An organization a bill can be from. */
export interface Supplier {
  id: number
  name: string
  time_zone: string
}

/** A bill on the dashboard. `days` is from today to its due date, negative once it has passed. */
export interface BriefBill {
  id: number
  supplier_name: string
  total_cents: number
  due_date: string
  time_zone: string
  days: number
}

export type MonthSpending = { month: string } & Record<Category, number>

export interface BillsFigures {
  unpaid: Summed
  overdue: Summed
  due_soon: BriefBill[]
  overdue_bills: BriefBill[]
  spending: MonthSpending[]
}
