import { download, edit, get, request } from '../../api'
import type { MoneyDocument } from '../types'
import type { InvoiceDashboard, InvoiceDetail, InvoiceForm, InvoiceList, PaymentInput, PickProduct } from './types'

export const invoicesApi = {
  invoices: (filter = '') => get<InvoiceList>(`/invoices${filter}`),
  forDeal: (dealId: number) => get<InvoiceList>(`/invoices?deal_id=${dealId}`),
  forOrganization: (orgId: number) => get<InvoiceList>(`/invoices?organization_id=${orgId}`),
  invoice: (id: number) => get<InvoiceDetail>(`/invoices/${id}`),
  create: (dealId: number) => request<InvoiceDetail>('POST', '/invoices', { deal_id: dealId }),
  save: (id: number, form: InvoiceForm, version: number | null) =>
    edit<InvoiceDetail>(`/invoices/${id}`, form, version),
  preview: (id: number, form: InvoiceForm) => request<MoneyDocument>('POST', `/invoices/${id}/preview`, form),
  issue: (id: number, form: InvoiceForm, version: number | null) =>
    request<InvoiceDetail>('POST', `/invoices/${id}/issue`, { ...form, version }),
  void: (id: number) => request<InvoiceDetail>('POST', `/invoices/${id}/void`),
  remove: (id: number) => request<{ ok: true }>('DELETE', `/invoices/${id}`),
  addPayment: (id: number, body: PaymentInput) => request<InvoiceDetail>('POST', `/invoices/${id}/payments`, body),
  removePayment: (id: number, paymentId: number) =>
    request<InvoiceDetail>('DELETE', `/invoices/${id}/payments/${paymentId}`),
  pdf: (id: number) => download(`/invoices/${id}/pdf`),
  dashboard: () => get<InvoiceDashboard>('/invoices/dashboard'),
  /** The price list, for the line picker. The products area keeps it, so it is read through the API. */
  products: () => get<PickProduct[]>('/products'),
}
