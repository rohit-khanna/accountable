import type { Locator, Page } from '@playwright/test'
import { Api, boxOf, card, expect, openUserMenu, signOut, tabTo, test, unique } from './helpers'

const LABEL = 'Search organizations, contacts, deals, products, quotes and invoices'

test('finds each kind by part of a name, in any case, from any page', async ({ page, request }) => {
  const api = new Api(request)
  const tag = unique('Éclair')
  const org = await api.org(`${tag} Bakery`)
  const jane = await api.contact(`Jane ${tag}`, { organization_id: org.id })
  const deal = await api.deal(org.id, { name: `${tag} renewal` })
  const box = page.getByRole('combobox', { name: LABEL })
  const text = tag.slice(1).toUpperCase()

  for (const [from, record] of [
    ['/', org],
    ['/pipeline', jane],
    [`/contacts/${jane.id}`, deal],
  ] as const) {
    await page.goto(from)
    await box.fill(` ${text} `)
    await expect(page.getByRole('option')).toHaveCount(3)
    await expect(page.getByRole('group', { name: 'Deals' }).getByRole('option')).toContainText('New')
    await page.locator('.finder-name').getByText(record.name, { exact: true }).click()
    await expect(page.getByRole('heading', { name: record.name, level: 1 })).toBeVisible()
    await expect(box).toHaveValue('')
    await expect(page.getByRole('listbox')).toHaveCount(0)
  }

  // The accented first letter is matched in the other case too.
  await box.fill(tag.toLowerCase())
  await expect(page.getByRole('option')).toHaveCount(3)
})

test('works with the keyboard only', async ({ page, request }) => {
  const org = await new Api(request).org(unique('Keyboard search'))
  await page.goto('/deals')
  const box = page.getByRole('combobox', { name: LABEL })
  await tabTo(page, box)
  await page.keyboard.type(org.name.toLowerCase())
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: org.name, level: 1 })).toBeVisible()
})

test('says when nothing matches', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('combobox', { name: LABEL }).fill('no such name')
  await expect(page.getByText('Nothing matches "no such name".').first()).toBeVisible()
})

const SHORTCUT = 'ControlOrMeta+k'
const keysHint = (page: Page) => page.locator('.finder-keys')

test('the shortcut moves from another field to the box and selects its text', async ({ page }) => {
  await page.goto('/deals')
  const box = page.getByRole('combobox', { name: LABEL })
  await box.fill('old words')
  const tableSearch = page.getByPlaceholder('Search deals')
  await tableSearch.focus()
  await expect(tableSearch).toBeFocused()
  await page.keyboard.press(SHORTCUT)
  await expect(box).toBeFocused()
  await page.keyboard.type('new')
  await expect(box).toHaveValue('new')
})

test('at phone width, the shortcut opens the box', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Search' })).toBeVisible()
  await page.keyboard.press(SHORTCUT)
  await expect(page.getByRole('combobox', { name: LABEL })).toBeFocused()
  await expect(keysHint(page)).toHaveCount(0)
})

test('the shortcut closes the user menu, and the box keeps the cursor', async ({ page }) => {
  await page.goto('/')
  await openUserMenu(page)
  await page.keyboard.press(SHORTCUT)
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: LABEL })).toBeFocused()
})

test('the shortcut leaves the cursor in an open dialog or card menu', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id)
  const focusIsInside = (layer: Locator) => layer.evaluate((el) => el.contains(document.activeElement))

  async function expectFocusStays(layer: Locator) {
    await expect.poll(() => focusIsInside(layer)).toBe(true)
    await page.keyboard.press(SHORTCUT)
    await expect(layer).toBeVisible()
    expect(await focusIsInside(layer)).toBe(true)
    await page.keyboard.press('Escape')
    await expect(layer).toHaveCount(0)
  }

  await page.goto(`/organizations/${org.id}`)
  await page.getByRole('button', { name: `Edit ${org.name}` }).click()
  await expectFocusStays(page.getByRole('dialog'))
  await page.getByRole('button', { name: `Delete ${org.name}` }).click()
  await expectFocusStays(page.getByRole('alertdialog'))

  await page.goto('/pipeline')
  await card(page, deal.name).getByRole('button', { name: /^Move/ }).click()
  await expectFocusStays(page.getByRole('menu'))
})

test("the browser's own action is stopped only when signed in", async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('combobox', { name: LABEL })).toBeVisible()
  // Runs after the app's own listener, and says if it stopped the browser's action.
  const pressed = () =>
    page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const mac = navigator.platform.startsWith('Mac')
          window.addEventListener('keydown', (e) => resolve(e.defaultPrevented), { once: true })
          const keys = { key: 'k', metaKey: mac, ctrlKey: !mac, bubbles: true, cancelable: true }
          document.body.dispatchEvent(new KeyboardEvent('keydown', keys))
        }),
    )
  expect(await pressed()).toBe(true)
  await signOut(page)
  expect(await pressed()).toBe(false)
})

for (const width of [768, 1280]) {
  test(`the placeholder and the shortcut both fit at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(keysHint(page)).toBeVisible()
    const room = await page.getByRole('combobox', { name: LABEL }).evaluate((el) => {
      const input = el as HTMLInputElement
      const { font } = getComputedStyle(input, '::placeholder')
      const pen = document.createElement('canvas').getContext('2d')
      if (!pen) throw new Error('No canvas')
      pen.font = font
      return input.clientWidth - pen.measureText(input.placeholder).width
    })
    expect(room).toBeGreaterThanOrEqual(0)
    const hint = await boxOf(keysHint(page))
    const search = await boxOf(page.locator('.finder .search'))
    expect(hint.x + hint.width).toBeLessThanOrEqual(search.x + search.width)
  })
}
