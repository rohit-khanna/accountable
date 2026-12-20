import type { Locator, Page } from '@playwright/test'
import { column, expect, openUserMenu, signInAs, signOut, TEST_EMAIL, test, watchConsole } from './helpers'

const LIGHT_PAGE = 'rgb(240, 244, 245)'
const DARK_PAGE = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const SEA_MIST = 'rgb(205, 216, 219)'
// The light ink and muted text colors, as the charts write them.
const LIGHT_CHART_TEXT = ['#073b4c', '#46656f']
const DARK_CHART_TEXT = ['#cdd8db', '#8fa6ad']

const html = (page: Page) => page.locator('html')
const body = (page: Page) => page.locator('body')

async function choose(page: Page, theme: 'Light' | 'Dark' | 'System') {
  await openUserMenu(page)
  await page.getByRole('menuitemradio', { name: theme }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

async function goDark(page: Page) {
  await choose(page, 'Dark')
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
}

test('System is the default and follows the device, live', async ({ page }) => {
  await page.goto('/')
  await openUserMenu(page)
  await expect(page.getByRole('menuitemradio', { name: 'System' })).toBeChecked()
  await expect(body(page)).toHaveCSS('background-color', LIGHT_PAGE)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(body(page)).toHaveCSS('background-color', DARK_PAGE)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(body(page)).toHaveCSS('background-color', LIGHT_PAGE)
})

test('a choice ignores the device, and is kept after a reload and after signing out', async ({ page }) => {
  const errors = watchConsole(page)
  await page.goto('/')
  await goDark(page)
  await page.reload()
  await expect(body(page)).toHaveCSS('background-color', DARK_PAGE)

  await signOut(page)
  await expect(body(page)).toHaveCSS('background-color', DARK_PAGE)
  await expect(page.locator('.panel')).toHaveCSS('background-color', BLACK)
  await signInAs(page, TEST_EMAIL)

  await page.emulateMedia({ colorScheme: 'dark' })
  await choose(page, 'Light')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await expect(body(page)).toHaveCSS('background-color', LIGHT_PAGE)
  expect(errors).toEqual([])
})

test('the theme is applied before the app loads, so a reload never flashes the other mode', async ({ page }) => {
  // With the app's script blocked, only the inline script in index.html can set the mode.
  await page.route('**/src/main.tsx', (route) => route.abort())
  for (const [saved, device, expected] of [
    ['dark', 'light', DARK_PAGE],
    ['light', 'dark', LIGHT_PAGE],
    ['system', 'dark', DARK_PAGE],
    ['system', 'light', LIGHT_PAGE],
    [null, 'dark', DARK_PAGE],
  ] as const) {
    await page.emulateMedia({ colorScheme: device })
    await page.goto('/')
    await page.evaluate((value) => {
      if (value) localStorage.setItem('accountable-theme', value)
      else localStorage.removeItem('accountable-theme')
    }, saved)
    await page.reload()
    const isDark = (await html(page).getAttribute('data-theme')) === 'dark'
    expect(isDark, `${saved} on a ${device} device`).toBe(expected === DARK_PAGE)
  }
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

const STAGE_NAMES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']

/** The fill and text color of each stage's element, once it is on the page. */
async function stageColors(find: (stage: string) => Locator) {
  const colors: Record<string, string[]> = {}
  for (const stage of STAGE_NAMES) {
    await expect(find(stage)).toBeVisible()
    colors[stage] = await find(stage).evaluate((el) => {
      const style = getComputedStyle(el)
      return [style.backgroundColor, style.color]
    })
  }
  return colors
}

test('stage chips have the colors of their pipeline column header, in both modes', async ({ page }) => {
  const chip = (stage: string) =>
    page
      .getByRole('table')
      .locator('.chip')
      .filter({ hasText: new RegExp(`^${stage}$`) })
      .first()
  const header = (stage: string) => column(page, stage).locator('.col-h')
  await page.goto('/deals')
  for (const theme of ['light', 'dark'] as const) {
    if (theme === 'dark') await goDark(page)
    await expect(html(page)).toHaveAttribute('data-theme', theme)
    await page.goto('/deals')
    const chips = await stageColors(chip)
    await page.goto('/pipeline')
    expect(chips, theme).toEqual(await stageColors(header))
  }
})
