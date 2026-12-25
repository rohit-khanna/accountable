import { edit, get, request } from '../../api'
import type { Bill, BillInput, BillList, BillsFigures, Supplier } from './types'

export const billsApi = {
  bills: (organizationId?: number) =>
    get<BillList>(organizationId === undefined ? '/bills' : `/bills?organization_id=${organizationId}`),
  bill: (id: number) => get<Bill>(`/bills/${id}`),
  suppliers: () => get<Supplier[]>('/bills/suppliers'),
  dashboard: () => get<BillsFigures>('/bills/dashboard'),
  createBill: (body: BillInput) => request<Bill>('POST', '/bills', body),
  updateBill: (id: number, body: BillInput, version: number | null) => edit<Bill>(`/bills/${id}`, body, version),
  markPaid: (id: number, paidDate: string, version: number | null) =>
    request<Bill>('POST', `/bills/${id}/paid`, { paid_date: paidDate, version }),
  markUnpaid: (id: number, version: number) => request<Bill>('POST', `/bills/${id}/unpaid`, { version }),
}
