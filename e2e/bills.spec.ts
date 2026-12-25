import type { Page } from '@playwright/test'
import { Api, expect, test, todayIn, unique } from './helpers'

const dialog = (page: Page) => page.getByRole('dialog')
const row = (page: Page, number: string) => page.locator('table.data tbody tr').filter({ hasText: number })

test('add, edit, mark paid and mark unpaid a bill, and see it on the supplier page and the dashboard', async ({
  page,
  request,
}) => {
  const api = new Api(request)
  const supplier = await api.org(unique('Supplier'), { type: 'supplier' })
  const number = unique('INV')

  await page.goto('/bills')
  await expect(page.getByRole('region', { name: 'Bill totals' })).toBeVisible()
  await page.getByRole('button', { name: 'Add bill' }).click()
  // Wait for the suppliers to load before picking one.
  await expect(dialog(page).getByLabel(/supplier/i)).toBeVisible()
  await dialog(page)
    .getByLabel(/supplier/i)
    .selectOption(String(supplier.id))
  await dialog(page)
    .getByLabel(/bill number/i)
    .fill(number)
  await dialog(page)
    .getByLabel(/category/i)
    .selectOption('software')
  await dialog(page)
    .getByLabel(/amount/i)
    .fill('800')
  await dialog(page).getByLabel(/tax/i).fill('62.50')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page)).toHaveCount(0)

  await page.getByRole('searchbox').fill(number)
  await expect(row(page, number)).toContainText('$862.50')
  await expect(row(page, number)).toContainText('Unpaid')

  // The same number again for the same supplier is refused.
  await page.getByRole('button', { name: 'Add bill' }).click()
  await expect(dialog(page).getByLabel(/supplier/i)).toBeVisible()
  await dialog(page)
    .getByLabel(/supplier/i)
    .selectOption(String(supplier.id))
  await dialog(page)
    .getByLabel(/bill number/i)
    .fill(number.toLowerCase())
  await dialog(page)
    .getByLabel(/category/i)
    .selectOption('office')
  await dialog(page)
    .getByLabel(/amount/i)
    .fill('5')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page)).toContainText(`already has a bill numbered ${number}.`)
  await dialog(page).getByRole('button', { name: 'Cancel' }).click()

  await row(page, number)
    .getByRole('button', { name: `Edit ${number}` })
    .click()
  await expect(dialog(page).getByLabel(/amount/i)).toHaveValue('800.00')
  await dialog(page)
    .getByLabel(/amount/i)
    .fill('900')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(row(page, number)).toContainText('$962.50')

  await row(page, number)
    .getByRole('button', { name: `Mark paid ${number}` })
    .click()
  await expect(dialog(page).getByLabel(/paid date/i)).toHaveValue(todayIn('America/New_York'))
  await dialog(page).getByRole('button', { name: 'Mark paid' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(row(page, number)).toContainText('Paid')
  await expect(row(page, number).getByRole('button', { name: `Edit ${number}` })).toHaveCount(0)

  await row(page, number)
    .getByRole('button', { name: `Mark unpaid ${number}` })
    .click()
  await expect(row(page, number).getByRole('button', { name: `Edit ${number}` })).toBeVisible()

  await page.goto(`/organizations/${supplier.id}`)
  await expect(page.getByRole('list', { name: 'Bills' })).toContainText(number)
  await expect(page.getByRole('heading', { name: 'Deals' })).toHaveCount(0)

  await page.goto('/')
  const section = page.getByRole('region', { name: 'Money' })
  await expect(section.getByRole('heading', { name: 'Bills to pay' })).toBeVisible()
  await expect(section.getByText('Paid bills, by the month they were paid')).toBeVisible()
})

test('an organization with bills cannot be deleted', async ({ page, request }) => {
  const api = new Api(request)
  const supplier = await api.org(unique('Supplier'), { type: 'supplier' })
  await api.call('post', '/bills', {
    organization_id: supplier.id,
    number: 'X-1',
    bill_date: todayIn('America/New_York', -5),
    due_date: todayIn('America/New_York', 25),
    amount_cents: 1000,
    tax_cents: 0,
    category: 'other',
  })
  await page.goto(`/organizations/${supplier.id}`)
  await expect(page.getByRole('list', { name: 'Bills' })).toContainText('X-1')
  await page.getByRole('button', { name: `Delete ${supplier.name}` }).click()
  const refusal = page.getByRole('alertdialog')
  await expect(refusal).toContainText(`${supplier.name} can't be deleted, because it has 1 bill.`)
  await expect(refusal.getByRole('button', { name: 'Close' })).toBeVisible()
})
