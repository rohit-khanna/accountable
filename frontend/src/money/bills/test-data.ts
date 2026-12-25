import type { Bill, BillList, BillsFigures, Supplier } from './types'

export const SUPPLIER: Supplier = { id: 7, name: 'Cloudnine Software', time_zone: 'America/Los_Angeles' }

export function makeBill(fields: Partial<Bill> = {}): Bill {
  return {
    id: 3,
    organization_id: SUPPLIER.id,
    supplier_name: SUPPLIER.name,
    time_zone: SUPPLIER.time_zone,
    number: 'CN-1001',
    bill_date: '2026-11-30',
    due_date: '2026-12-30',
    paid_date: null,
    amount_cents: 80000,
    tax_cents: 6250,
    total_cents: 86250,
    category: 'software',
    notes: 'Annual seats',
    status: 'unpaid',
    created_at: '2026-11-30T17:00:00Z',
    added_by: 'sam.taylor@acme.com',
    changed_by: 'sam.taylor@acme.com',
    version: 2,
    ...fields,
  }
}

export function makeBillList(bills: Bill[]): BillList {
  return {
    bills,
    totals: {
      unpaid: { total_cents: 1201500, count: 8 },
      overdue: { total_cents: 126250, count: 3 },
      paid_12_months: { total_cents: 14220400, count: 59 },
    },
  }
}

export function makeFigures(fields: Partial<BillsFigures> = {}): BillsFigures {
  return {
    unpaid: { total_cents: 1201500, count: 8 },
    overdue: { total_cents: 126250, count: 3 },
    due_soon: [
      {
        id: 1,
        supplier_name: 'Elm Street Offices',
        total_cents: 315000,
        due_date: '2026-12-26',
        time_zone: 'America/New_York',
        days: 7,
      },
      {
        id: 2,
        supplier_name: 'Bold Ink Marketing',
        total_cents: 420000,
        due_date: '2027-01-12',
        time_zone: 'America/New_York',
        days: 24,
      },
    ],
    overdue_bills: [
      {
        id: 4,
        supplier_name: 'Kestrel Contracting',
        total_cents: 95000,
        due_date: '2026-12-10',
        time_zone: 'Europe/London',
        days: -9,
      },
    ],
    spending: Array.from({ length: 12 }, (_, i) => ({
      month: `2026-${String(i + 1).padStart(2, '0')}`,
      software: 240000,
      contractors: 380000,
      travel: i % 2 ? 0 : 110000,
      office: 315000,
      marketing: 90000,
      other: 12000,
    })),
    ...fields,
  }
}
