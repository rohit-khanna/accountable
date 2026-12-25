import type { Page } from '@playwright/test'
import { boxOf, expect, test } from './helpers'

const NARROWEST = { width: 1280, height: 800 }
// September has the longest name, so its date takes the most room.
const LONGEST_DATE = new Date('2026-09-30T16:00:00Z')
const SECTIONS = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline', 'Products']
const HINT = 'Search organizations, contacts, deals, products, quotes and invoices'

const topBar = (page: Page) => page.getByRole('banner')
const mainLinks = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('link')
const moneyMenu = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Money' })

/** The items of the top bar, from left to right. */
async function barItems(page: Page) {
  const bar = topBar(page)
  const links = await mainLinks(page).all()
  return [
    bar.locator('.mark'),
    ...links,
    moneyMenu(page),
    bar.getByRole('search'),
    bar.locator('time'),
    bar.getByRole('button', { name: /^Menu for/ }),
  ]
}

test('at 1280 px the top bar fits on one line on every section', async ({ page }) => {
  await page.setViewportSize(NARROWEST)
  await page.clock.setFixedTime(LONGEST_DATE)
  await page.goto('/')
  for (const section of SECTIONS) {
    await mainLinks(page).filter({ hasText: section }).click()
    await expect(page.getByRole('heading', { name: section, level: 1 })).toBeVisible()
    await expect(page.locator('.loading')).toHaveCount(0)
    // Below 1440 px the date is short, to leave room for the Money menu.
    await expect(topBar(page).locator('time')).toHaveText('Sep 30, 2026')

    const bar = await boxOf(topBar(page))
    let end = 0
    for (const item of await barItems(page)) {
      const box = await boxOf(item)
      expect(box.x, `${section}: ${item} starts after the item before it`).toBeGreaterThanOrEqual(end)
      expect(box.y + box.height / 2, `${section}: ${item} is on the line`).toBeCloseTo(bar.y + bar.height / 2, 0)
      end = box.x + box.width
    }
    expect(end).toBeLessThanOrEqual(NARROWEST.width)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(NARROWEST.width)
  }
})

test('at 1280 px the search hint is not cut off', async ({ page }) => {
  await page.setViewportSize(NARROWEST)
  await page.clock.setFixedTime(LONGEST_DATE)
  await page.goto('/')
  await expect(topBar(page).locator('time')).toBeVisible()
  const { hint, room } = await page.getByRole('combobox', { name: HINT }).evaluate(async (input: HTMLInputElement) => {
    await document.fonts.ready
    const style = getComputedStyle(input, '::placeholder')
    const pen = document.createElement('canvas').getContext('2d')
    if (!pen) throw new Error('No canvas to measure with')
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    return { hint: pen.measureText(input.placeholder).width, room: input.clientWidth }
  })
  expect(hint).toBeGreaterThan(0)
  expect(room).toBeGreaterThanOrEqual(hint)
})

test('the links stay in view and work after scrolling down', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)
  await page.mouse.move(NARROWEST.width / 2, NARROWEST.height / 2)
  await page.mouse.wheel(0, 2000)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  const link = mainLinks(page).filter({ hasText: 'Deals' })
  await expect(link).toBeInViewport({ ratio: 1 })
  await link.click()
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
})

test('the search results are fully on screen', async ({ page }) => {
  await page.setViewportSize(NARROWEST)
  await page.goto('/')
  await page.getByRole('combobox', { name: HINT }).fill('re')
  await expect(page.getByRole('option').first()).toBeVisible()
  await expect(page.locator('.finder-panel')).toBeInViewport({ ratio: 1 })
})

test('the date is in the top bar, not beside the Dashboard title', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.page-h')).toHaveText('Dashboard')
  await expect(topBar(page).locator('time')).toHaveText(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/)
})
