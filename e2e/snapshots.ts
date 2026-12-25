import path from 'node:path'
import type { APIRequestContext, Page } from '@playwright/test'
import { expect, signInAs, TEST_EMAIL, test } from './helpers'

const FOLDER = path.join(__dirname, '..', 'docs', 'snapshots')

type Row = { id: number; status?: string }

/** The id of the first record in a list from the API, or of the first one with the status given. */
async function firstId(request: APIRequestContext, address: string, key?: string, status?: string): Promise<number> {
  const body = await (await request.get(address)).json()
  const rows: Row[] = key ? body[key] : body
  const row = rows.find((r) => !status || r.status === status)
  if (!row) throw new Error(`No record in ${address}${status ? ` with status ${status}` : ''}`)
  return row.id
}

/** Opens a page, waits for its data, and saves a picture of the whole page. */
async function snap(page: Page, address: string, name: string) {
  await page.goto(address)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: path.join(FOLDER, `${name}.png`), fullPage: true, animations: 'disabled' })
}

test('take a picture of every page in dark mode', async ({ page, request }) => {
  await page.goto('/')
  await signInAs(page, TEST_EMAIL)
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()

  const pages: [string, string][] = [
    ['/', 'dashboard'],
    ['/organizations', 'organizations'],
    [`/organizations/${await firstId(request, '/api/organizations')}`, 'organization'],
    ['/contacts', 'contacts'],
    [`/contacts/${await firstId(request, '/api/contacts')}`, 'contact'],
    ['/deals', 'deals'],
    [`/deals/${await firstId(request, '/api/deals')}`, 'deal'],
    ['/pipeline', 'pipeline'],
    ['/products', 'products'],
    [`/products/${await firstId(request, '/api/products')}`, 'product'],
    ['/quotes', 'quotes'],
    [`/quotes/${await firstId(request, '/api/quotes', 'quotes', 'draft')}`, 'quote-draft'],
    [`/quotes/${await firstId(request, '/api/quotes', 'quotes', 'sent')}`, 'quote-sent'],
    ['/invoices', 'invoices'],
    [`/invoices/${await firstId(request, '/api/invoices', 'invoices', 'draft')}`, 'invoice-draft'],
    [`/invoices/${await firstId(request, '/api/invoices', 'invoices', 'issued')}`, 'invoice-sent'],
    ['/bills', 'bills'],
    [`/bills/${await firstId(request, '/api/bills', 'bills')}`, 'bill'],
    ['/settings', 'settings'],
  ]
  for (const [address, name] of pages) await snap(page, address, name)
})
