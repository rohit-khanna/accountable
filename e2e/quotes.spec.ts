import type { Page } from '@playwright/test'
import { Api, expect, test, unique } from './helpers'

const line = (page: Page, n: number) => page.getByRole('listitem', { name: `Line ${n}` })
const preview = (page: Page) => page.locator('.quote-preview')

async function addLine(page: Page, n: number, product: string, quantity: string) {
  await page.getByRole('button', { name: 'Add line' }).click()
  await line(page, n).getByLabel('Product').selectOption({ label: product })
  // Picking the product fills in the line before the quantity is changed.
  await expect(line(page, n).getByLabel('Name')).toHaveValue(product)
  await line(page, n).getByLabel('Qty').fill(quantity)
}

test('make a quote on a deal, send it, download it and accept it', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const contact = await api.contact(unique('Buyer'), {
    organization_id: org.id,
    email: `buyer${Date.now()}@example.com`,
  })
  const deal = await api.deal(org.id, { stage: 'negotiation', main_contact_id: contact.id })
  const license = unique('License')
  const seat = unique('Seat')
  await api.call('post', '/products', { name: license, price_cents: 120_000 })
  await api.call('post', '/products', { name: seat, price_cents: 4_950 })

  await page.goto(`/deals/${deal.id}`)
  const panel = page.getByRole('region', { name: 'Quotes' })
  await expect(panel.getByText('No quotes yet.')).toBeVisible()
  await panel.getByRole('link', { name: 'New quote' }).click()
  await expect(page.getByRole('heading', { name: 'New quote', level: 1 })).toBeVisible()
  // The product list must be loaded before a product can be picked.
  await page.getByRole('button', { name: 'Add line' }).click()
  await expect(line(page, 1).getByRole('option', { name: license })).toBeAttached()
  await line(page, 1).getByRole('button', { name: 'Remove line 1' }).click()

  await addLine(page, 1, license, '2')
  await addLine(page, 2, seat, '3')
  await addLine(page, 3, seat, '1')
  await line(page, 3).getByLabel('Unit price ($)').fill('19.99')
  // $2,400.00 + $148.50 + $19.99, with 6.25% tax from the sample settings.
  await expect(preview(page)).toContainText('$2,568.49')
  await expect(preview(page)).toContainText('$2,729.02')

  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page).toHaveURL(/\/quotes\/\d+$/)
  const title = page.getByRole('heading', { level: 1 })
  await expect(title).toContainText('Draft')
  const number = ((await title.locator('.mono').textContent()) ?? '').trim()
  expect(number).toMatch(/^QT-\d{4,}$/)

  await page.getByRole('button', { name: 'Mark sent' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mark sent' }).click()
  await expect(title).toContainText('Sent')
  await expect(page.getByRole('article', { name: `QUOTE ${number}` })).toContainText('$2,729.02')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  expect((await download).suggestedFilename()).toBe(`${number}.pdf`)

  await page.getByRole('button', { name: 'Mark accepted' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText(`${deal.name} moves to Won with a value of $2,569`)
  await dialog.getByRole('button', { name: 'Accept' }).click()
  await expect(title).toContainText('Accepted')

  await page.getByRole('link', { name: deal.name }).click()
  await expect(page.getByRole('heading', { name: deal.name, level: 1 })).toContainText('Won')
  await expect(page.locator('main')).toContainText('$2,569')
  await expect(page.getByRole('region', { name: 'Quotes' }).getByRole('link', { name: number })).toBeVisible()
})
