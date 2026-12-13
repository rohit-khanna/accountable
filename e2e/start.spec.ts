import { expect, test } from '@playwright/test'
import { textOf, watchConsole } from './helpers'

test('opens on the dashboard with sample data on every section, and no console errors', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)

  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')

  for (const section of ['Organizations', 'Contacts', 'Deals']) {
    await nav.getByRole('link', { name: section }).click()
    await expect(page).toHaveURL(new RegExp(`/${section.toLowerCase()}$`))
    await expect(nav.getByRole('link', { name: section })).toHaveAttribute('aria-current', 'page')
    await expect(nav.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current', 'page')
    await expect(page.locator('table.data tbody tr').nth(10)).toBeVisible()
  }
  await nav.getByRole('link', { name: 'Pipeline' }).click()
  await expect(nav.getByRole('link', { name: 'Pipeline' })).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('article.card').nth(20)).toBeVisible()
  expect(errors).toEqual([])
})

test('each record page has its own address; back and refresh work', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/organizations')
  const first = page.locator('table.data tbody tr').first().getByRole('link').first()
  const name = await textOf(first)
  await first.click()
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/organizations$/)
  await page.goForward()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})

test('linked names open their records', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/deals')
  const row = page.locator('table.data tbody tr').first()
  const orgName = await textOf(row.getByRole('cell').nth(1))
  await row.getByRole('cell').nth(1).getByRole('link').click()
  await expect(page.getByRole('heading', { name: orgName, level: 1 })).toBeVisible()

  const contactLink = page.getByRole('list', { name: 'Contacts' }).getByRole('link').first()
  const contactName = await textOf(contactLink)
  await contactLink.click()
  await expect(page).toHaveURL(/\/contacts\/\d+$/)
  await expect(page.getByRole('heading', { name: contactName, level: 1 })).toBeVisible()

  await page.goto('/pipeline')
  const cardLink = page.locator('article.card').first().locator('a.c-name')
  const dealName = await textOf(cardLink)
  await cardLink.click()
  await expect(page.getByRole('heading', { name: dealName, level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})

test('no console errors on any page', async ({ page, request }) => {
  const errors = watchConsole(page)
  const [org] = await (await request.get('/api/organizations')).json()
  const [contact] = await (await request.get('/api/contacts')).json()
  const [deal] = await (await request.get('/api/deals')).json()
  for (const path of [
    '/',
    '/organizations',
    '/contacts',
    '/deals',
    '/pipeline',
    `/organizations/${org.id}`,
    `/contacts/${contact.id}`,
    `/deals/${deal.id}`,
  ]) {
    await page.goto(path)
    await expect(page.locator('.loading')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
