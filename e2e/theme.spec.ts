import { expect, type Page, test } from '@playwright/test'
import { Api, watchConsole } from './helpers'

const LIGHT_PAGE = 'rgb(240, 244, 245)'
const DARK_PAGE = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const SEA_MIST = 'rgb(205, 216, 219)'
// The light ink and muted text colors, as the charts write them.
const LIGHT_CHART_TEXT = ['#073b4c', '#46656f']
const DARK_CHART_TEXT = ['#cdd8db', '#8fa6ad']

const html = (page: Page) => page.locator('html')
const toggle = (page: Page, name: 'Dark mode' | 'Light mode') => page.getByRole('button', { name, exact: true })

async function goDark(page: Page) {
  await toggle(page, 'Dark mode').click()
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
}

test('light mode is the default', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await expect(html(page)).not.toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)
  await expect(toggle(page, 'Dark mode')).toBeVisible()
})

test('the toggle is on every page', async ({ page, request }) => {
  const org = await new Api(request).org()
  for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', `/organizations/${org.id}`]) {
    await page.goto(path)
    await expect(toggle(page, 'Dark mode'), path).toBeVisible()
  }
})

test('the toggle switches the mode and the choice is kept after a reload', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await goDark(page)
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE)

  await page.reload()
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('body')).toHaveCSS('background-color', DARK_PAGE)
  await expect(toggle(page, 'Light mode')).toBeVisible()

  await toggle(page, 'Light mode').click()
  await page.reload()
  await expect(toggle(page, 'Dark mode')).toBeVisible()
  await expect(html(page)).not.toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('body')).toHaveCSS('background-color', LIGHT_PAGE)
  expect(errors).toEqual([])
})

test('the saved mode is applied before the app loads, so a reload never flashes light', async ({ page }) => {
  await page.goto('/')
  await goDark(page)
  // With the app's script blocked, only the inline script in index.html can set the mode.
  await page.route('**/src/main.tsx', (route) => route.abort())
  await page.reload()
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
})

test('dialogs follow the mode', async ({ page }) => {
  await page.goto('/organizations')
  await goDark(page)
  await page.getByRole('button', { name: 'Add organization' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveCSS('background-color', BLACK)
  await expect(dialog).toHaveCSS('color', SEA_MIST)
})

test('charts follow the mode without a reload', async ({ page }) => {
  await page.goto('/')
  const labels = page.getByTestId('revenue-chart').locator('.recharts-xAxis-tick-labels text')
  await expect(labels.first()).toBeVisible()
  expect(LIGHT_CHART_TEXT).toContain(await labels.first().getAttribute('fill'))

  await goDark(page)
  await expect(labels.first()).toHaveAttribute('fill', DARK_CHART_TEXT[1])
  const fills = await labels.evaluateAll((els) => els.map((e) => e.getAttribute('fill')))
  for (const fill of fills) expect(DARK_CHART_TEXT).toContain(fill)
})

test('the pipeline follows the mode', async ({ page }) => {
  await page.goto('/pipeline')
  await goDark(page)
  await expect(page.getByRole('region', { name: 'Won' }).locator('.col-h')).toHaveCSS('background-color', SEA_MIST)
})
