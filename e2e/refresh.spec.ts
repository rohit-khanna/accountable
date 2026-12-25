import type { Page } from '@playwright/test'
import { Api, boxOf, expect, test, unique } from './helpers'

const PHONE = { width: 375, height: 667 }
const icon = (page: Page) => page.getByTestId('refresh').locator('svg')
const title = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })
const goTo = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()

/** Holds back the replies to a path of the API until the returned function is called. */
async function hold(page: Page, path: string) {
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`**/api${path}`, async (route) => {
    await released
    await route.continue()
  })
  return release
}

/** Opens a page, leaves it, and comes back while its data is held back. */
async function comeBack(page: Page, address: string, name: string, path: string) {
  await page.goto(address)
  await expect(title(page, name)).toBeVisible()
  await expect(page.locator('.loading')).toHaveCount(0)
  await goTo(page, address === '/organizations' ? 'Contacts' : 'Organizations')
  await expect(title(page, name)).toHaveCount(0)
  await expect(page.locator('.loading')).toHaveCount(0)
  const release = await hold(page, path)
  await page.goBack()
  await expect(title(page, name)).toBeVisible()
  return release
}

test('going back to the dashboard shows the older data and the icon until the reply arrives', async ({ page }) => {
  const release = await comeBack(page, '/', 'Dashboard', '/dashboard')
  await expect(page.getByTestId('kpi-won-count')).toBeVisible()
  await expect(icon(page)).toBeVisible()
  await expect(icon(page)).toHaveCSS('animation-name', 'turn')
  release()
  await expect(icon(page)).toHaveCount(0)
})

test('the icon shows on every other page, and on the pipeline in both layouts', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const contact = await api.contact()
  const deal = await api.deal(org.id)
  const pages = [
    ['/organizations', 'Organizations', '/organizations'],
    ['/contacts', 'Contacts', '/contacts'],
    ['/deals', 'Deals', '/deals'],
    ['/pipeline', 'Pipeline', '/deals'],
    [`/organizations/${org.id}`, org.name, `/organizations/${org.id}`],
    [`/contacts/${contact.id}`, contact.name, `/contacts/${contact.id}`],
    [`/deals/${deal.id}`, deal.name, `/deals/${deal.id}`],
  ]
  for (const [address, name, path] of pages) {
    const release = await comeBack(page, address, name, path)
    await expect(icon(page), address).toBeVisible()
    if (address === '/pipeline') {
      await page.setViewportSize(PHONE)
      await expect(page.getByRole('group', { name: 'Stage' })).toBeVisible()
      await expect(icon(page), 'pipeline on a phone').toBeVisible()
      await page.setViewportSize({ width: 1440, height: 900 })
    }
    release()
    await expect(icon(page), address).toHaveCount(0)
    await page.unrouteAll({ behavior: 'wait' })
  }
})

test('the icon goes away after the last try of a failed fetch', async ({ page }) => {
  await page.goto('/deals')
  await expect(page.locator('.loading')).toHaveCount(0)
  await goTo(page, 'Organizations')
  await expect(title(page, 'Organizations')).toBeVisible()
  let tries = 0
  await page.route('**/api/deals', (route) => {
    tries += 1
    return route.fulfill({ status: 500, json: { detail: 'Broken' } })
  })
  await goTo(page, 'Deals')
  await expect(icon(page)).toBeVisible()
  await expect(icon(page)).toHaveCount(0, { timeout: 15_000 })
  expect(tries).toBe(4)
})

test('a slow search in the top bar does not show the icon', async ({ page }) => {
  await page.goto('/deals')
  await expect(page.locator('.loading')).toHaveCount(0)
  await expect(icon(page)).toHaveCount(0)
  const release = await hold(page, '/search**')
  const asked = page.waitForRequest('**/api/search**')
  await page
    .getByRole('combobox', { name: 'Search organizations, contacts, deals, products, quotes and invoices' })
    .fill('acme')
  await asked
  // Longer than the 300 ms after which the icon would show.
  await page.waitForTimeout(600)
  await expect(icon(page)).toHaveCount(0)
  release()
})

test('nothing moves when the icon goes away', async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, PHONE]) {
    await page.setViewportSize(size)
    const release = await comeBack(page, '/', 'Dashboard', '/dashboard')
    const places = async () => [await boxOf(title(page, 'Dashboard')), await boxOf(page.locator('.headline'))]
    await expect(icon(page)).toBeVisible()
    const before = await places()
    release()
    await expect(icon(page)).toHaveCount(0)
    expect(await places()).toEqual(before)
    await page.unrouteAll({ behavior: 'wait' })
  }
})

test('with reduced motion, the icon shows without turning', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const release = await comeBack(page, '/deals', 'Deals', '/deals')
  await expect(icon(page)).toBeVisible()
  await expect(icon(page)).toHaveCSS('animation-name', 'none')
  release()
})

test('on a phone, the icon is in view beside a long record name and covers nothing', async ({ page, request }) => {
  await page.setViewportSize(PHONE)
  const org = await new Api(request).org(
    unique('Schleswig-Holsteinische Landwirtschaftsversicherungsgesellschaft International'),
  )
  const path = `/organizations/${org.id}`
  const release = await comeBack(page, path, org.name, path)
  await expect(icon(page)).toBeVisible()
  const space = await boxOf(page.getByTestId('refresh'))
  const name = await boxOf(title(page, org.name))
  const edit = await boxOf(page.getByRole('button', { name: `Edit ${org.name}` }))
  expect(space.x).toBeGreaterThanOrEqual(name.x + name.width)
  expect(space.x + space.width).toBeLessThanOrEqual(PHONE.width)
  expect(space.y + space.height).toBeLessThanOrEqual(edit.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PHONE.width)
  release()
})
