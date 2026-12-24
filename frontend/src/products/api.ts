import { edit, get, request } from '../api'
import type { Product, ProductInput } from './types'

export const api = {
  products: () => get<Product[]>('/products'),
  product: (id: number) => get<Product>(`/products/${id}`),
  createProduct: (body: ProductInput) => request<Product>('POST', '/products', body),
  updateProduct: (id: number, body: ProductInput, version: number | null) =>
    edit<Product>(`/products/${id}`, body, version),
  archiveProduct: (id: number) => request<Product>('POST', `/products/${id}/archive`),
  restoreProduct: (id: number) => request<Product>('POST', `/products/${id}/restore`),
}
