import type { Page } from '@playwright/test'
import type { Product } from '../frontend/src/products/types'
import { Api, expect, test, unique } from './helpers'

const LABEL = 'Search organizations, contacts, deals, products, quotes and invoices'
const rows = (page: Page) => page.locator('table.data tbody tr')
const row = (page: Page, name: string) => rows(page).filter({ hasText: name })
const dialog = (page: Page) => page.getByRole('dialog')

test('add, edit, find, archive and restore a product', async ({ page }) => {
  const name = unique('Onboarding call')
  await page.goto('/products')
  await expect(page.locator('table.data thead th')).toHaveText(['Name', 'Description', 'Unit price', 'Actions'])

  await page.getByRole('button', { name: 'Add product' }).click()
  await dialog(page).getByLabel('Name').fill(name)
  await dialog(page).getByLabel('Unit price ($)').fill('1,200.5')
  await dialog(page).getByLabel('Description').fill('One hour on a video call')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page)).toHaveCount(0)

  await page.getByRole('searchbox').fill(name)
  await expect(row(page, name)).toContainText('$1,200.50')
  await page.getByRole('button', { name: `Edit ${name}` }).click()
  await expect(dialog(page).getByLabel('Unit price ($)')).toHaveValue('1200.50')
  await dialog(page).getByLabel('Unit price ($)').fill('49.5')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(row(page, name)).toContainText('$49.50')

  // The top-bar search finds it and opens its page.
  const box = page.getByRole('combobox', { name: LABEL })
  await box.fill(name.toUpperCase())
  const option = page.getByRole('group', { name: 'Products' }).getByRole('option')
  await expect(option).toContainText('$49.50')
  await option.click()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await expect(page.getByText('Last changed by')).toBeVisible()

  // Archived: hidden from the table, marked in search, and only Restore on its page.
  await page.getByRole('button', { name: `Archive ${name}` }).click()
  await expect(page.getByRole('button', { name: `Restore ${name}` })).toBeVisible()
  await expect(page.getByRole('button', { name: `Edit ${name}` })).toHaveCount(0)
  await box.fill(name)
  await expect(page.getByRole('group', { name: 'Products' }).getByRole('option')).toContainText('Archived')
  await box.press('Escape')

  await page.goto('/products')
  await expect(page.locator('.loading')).toHaveCount(0)
  await page.getByRole('searchbox').fill(name)
  await expect(rows(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Show archived' }).click()
  await expect(row(page, name)).toContainText('Archived')
  await row(page, name)
    .getByRole('button', { name: `Restore ${name}` })
    .click()
  await expect(row(page, name).getByRole('button', { name: `Edit ${name}` })).toBeVisible()
  await expect(row(page, name)).not.toContainText('Archived')
})

test('two products cannot share a name, whatever the case', async ({ page, request }) => {
  const name = unique('Site visit')
  await new Api(request).call<Product>('post', '/products', { name, price_cents: 50_000 })
  await page.goto('/products')
  await page.getByRole('button', { name: 'Add product' }).click()
  await dialog(page).getByLabel('Name').fill(name.toUpperCase())
  await dialog(page).getByLabel('Unit price ($)').fill('500')
  await dialog(page).getByRole('button', { name: 'Save' }).click()
  await expect(dialog(page)).toContainText(`A product called ${name} already exists.`)
})

test('the sample data has products, with archived ones hidden at first', async ({ page }) => {
  await page.goto('/products')
  await expect(row(page, 'Training day')).toContainText('$1,850.00')
  await expect(row(page, 'Platform license, Legacy')).toHaveCount(0)
  await page.getByRole('button', { name: 'Show archived' }).click()
  await expect(row(page, 'Platform license, Legacy')).toContainText('Archived')
})
