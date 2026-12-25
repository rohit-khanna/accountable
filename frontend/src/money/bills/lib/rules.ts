import { type PriceMessages, parsePrice } from '../../../lib/cents'
import { toLocalInput } from '../../../lib/format'
import type { Bill, BillStatus, Category } from '../types'

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'software', label: 'Software' },
  { id: 'contractors', label: 'Contractors' },
  { id: 'travel', label: 'Travel' },
  { id: 'office', label: 'Office' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'other', label: 'Other' },
]

export const categoryLabel = (id: Category) => CATEGORIES.find((c) => c.id === id)?.label ?? id

export const AMOUNT_MESSAGES: PriceMessages = {
  invalid: 'Enter an amount in dollars and cents, such as 49.50.',
  tooHigh: 'Enter an amount of $1,000,000.00 or less.',
}

/** The amount and tax typed in dollars, as cents, or the messages to show beside them. The amount must be
 * more than zero, and the tax can be zero. */
export function parseAmounts(amount: string, tax: string) {
  const errors: Record<string, string> = {}
  const amountCents = parsePrice(amount, AMOUNT_MESSAGES)
  const taxCents = parsePrice(tax, AMOUNT_MESSAGES)
  if ('error' in amountCents) errors.amount_cents = amountCents.error
  else if (amountCents.cents === 0) errors.amount_cents = 'Enter an amount of more than $0.00.'
  if ('error' in taxCents) errors.tax_cents = taxCents.error
  if ('error' in amountCents || 'error' in taxCents) return { errors }
  return { errors, amountCents: amountCents.cents, taxCents: taxCents.cents }
}

/** The due date starts this many days after the bill date. */
export const DUE_DAYS = 30
/** Bills due within this many days of today show on the dashboard's timeline, as the backend works out. */
export const DUE_SOON_DAYS = 30
/** The longest bill number, as the backend allows. */
export const MAX_NUMBER_LENGTH = 50

/** A date such as "2026-12-15", that many days later. */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Today's date in a zone, such as "2026-12-15". */
export const todayIn = (zone: string) => toLocalInput(new Date(), zone).slice(0, 10)

export type BillFilter = 'all' | BillStatus

export const FILTERS: { id: BillFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'paid', label: 'Paid' },
]

/** Unpaid includes the overdue bills, as the totals strip does. */
export function matchesFilter(bill: Bill, filter: BillFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'unpaid') return bill.status !== 'paid'
  return bill.status === filter
}
