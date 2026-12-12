import { expect, test } from '@playwright/test'
import { Api, todayIn } from './helpers'

const ZONE = /\b([A-Z]{3,4}|GMT[+-]\d{1,2}(:\d\d)?|GMT)$/

test('dates and times on screen show a zone name', async ({ page }) => {
  await page.goto('/deals')
  await expect(page.locator('table.data tbody tr').first()).toBeVisible()
  const dates = await page.locator('table.data tbody tr td:nth-child(7) .with-tag').allTextContents()
  const shown = dates.map((t) => t.replace('Late', '').trim()).filter(Boolean)
  expect(shown.length).toBeGreaterThan(10)
  for (const text of shown) expect(text).toMatch(ZONE)

  await page.goto('/')
  await expect(page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)
  const times = await page.getByRole('list', { name: 'Recent activity' }).locator('.meta span').allTextContents()
  expect(times).toHaveLength(10)
  for (const text of times) expect(text).toMatch(/\d{1,2}:\d\d [AP]M /)
  for (const text of times) expect(text).toMatch(ZONE)
})

test("a record in a non-US organization uses that organization's today", async ({ page, request }) => {
  const api = new Api(request)
  const tokyo = await api.org(undefined, { time_zone: 'Asia/Tokyo' })
  const ny = await api.org(undefined, { time_zone: 'America/New_York' })
  const planned = todayIn('Asia/Tokyo')
  const yesterdayTokyo = new Date(Date.parse(`${planned}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10)
  const tokyoDeal = await api.deal(tokyo.id, { planned_close_date: yesterdayTokyo })
  const nyDeal = await api.deal(ny.id, { planned_close_date: yesterdayTokyo })
  expect(tokyoDeal.late).toBe(true)
  expect(nyDeal.late).toBe(todayIn('America/New_York') > yesterdayTokyo)

  await page.goto(`/deals/${tokyoDeal.id}`)
  await expect(page.locator('.details')).toContainText(/GMT\+9|JST/)
  await expect(page.getByText('Late', { exact: true }).first()).toBeVisible()

  const won = await api.move(tokyoDeal.id, 'won')
  expect(won.actual_close_date).toBe(todayIn('Asia/Tokyo'))
})
