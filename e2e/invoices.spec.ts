import type { Product } from '../frontend/src/products/types'
import { Api, expect, test, unique } from './helpers'

const LABEL = 'Search organizations, contacts, deals, products, quotes and invoices'

test('from a won deal: make an invoice, issue it, record payments until paid, download it and find it', async ({
  page,
  request,
}) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { stage: 'won', value: 1000 })
  const product = await api.call<Product>('post', '/products', { name: unique('Workshop'), price_cents: 30_000 })

  await page.goto(`/deals/${deal.id}`)
  const panel = page.getByRole('region', { name: 'Invoices' })
  await expect(panel.getByTestId('deal-invoiced')).toHaveText('Invoiced $0.00 of $1,000 · $1,000.00 left')
  await panel.getByRole('button', { name: 'New invoice' }).click()
  await expect(page.getByRole('heading', { name: /Draft invoice/, level: 1 })).toBeVisible()

  // Wait for the price list before picking from it.
  await page.getByRole('button', { name: 'Add a line' }).click()
  const picker = page.getByRole('combobox', { name: 'Line 1 product' })
  await expect(picker.getByRole('option', { name: product.name })).toBeAttached()
  await picker.selectOption({ label: product.name })
  await page.getByRole('textbox', { name: 'Line 1 quantity' }).fill('2')
  const preview = page.getByRole('article', { name: 'INVOICE draft' })
  await expect(preview.getByText('Subtotal').locator('..')).toContainText('$600.00')
  await expect(page.getByTestId('left-to-invoice')).toContainText('Left to invoice on this deal: $400.00 of $1,000.00.')

  await page.getByRole('button', { name: 'Issue' }).click()
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toContainText(/INV-\d{4}/)
  const number = ((await title.textContent()) ?? '').match(/INV-\d{4,}/)?.[0] ?? ''
  await expect(title).toContainText('Issued')

  // A part payment, then the rest.
  await page.getByRole('button', { name: 'Record payment' }).click()
  const dialog = page.getByRole('dialog', { name: 'Record payment' })
  await dialog.getByLabel('Amount ($)').fill('100')
  await dialog.getByLabel('Method').selectOption({ label: 'Card' })
  await dialog.getByRole('button', { name: 'Record payment' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(title).toContainText('Part paid')
  await expect(page.getByRole('article', { name: `INVOICE ${number}` })).toContainText('PART PAID')

  await page.getByRole('button', { name: 'Record payment' }).click()
  await expect(dialog.getByLabel('Amount ($)')).not.toHaveValue('')
  await dialog.getByLabel('Method').selectOption({ label: 'Bank transfer' })
  await dialog.getByRole('button', { name: 'Record payment' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(title).toContainText('Paid')
  await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  expect((await download).suggestedFilename()).toBe(`${number}.pdf`)

  // The top-bar search finds it by part of its number.
  await page.getByRole('combobox', { name: LABEL }).fill(number.slice(-4))
  const option = page.getByRole('group', { name: 'Invoices' }).getByRole('option', { name: new RegExp(number) })
  await expect(option).toContainText('Paid')

  // The Invoices list has it, and the deal's panel counts it.
  await page.goto('/invoices')
  await page.getByRole('searchbox').fill(number)
  await expect(page.locator('table.data tbody tr')).toContainText(number)
  await page.goto(`/deals/${deal.id}`)
  await expect(panel.getByTestId('deal-invoiced')).toHaveText('Invoiced $600.00 of $1,000 · $400.00 left')
})

test('the dashboard shows what customers owe and the payments received', async ({ page }) => {
  await page.goto('/')
  const money = page.getByRole('region', { name: 'Money' })
  await expect(money.getByRole('region', { name: 'What customers owe' }).getByTestId('owed-total')).toBeVisible()
  await expect(money.getByRole('region', { name: 'Payments received' }).getByTestId('payments-total')).toBeVisible()
})
