import { expect, test } from '@playwright/test'
import type { Dashboard } from '../frontend/src/types'
import { Api, money, textOf, todayIn, unique } from './helpers'

test('key figures match the API', async ({ page, request }) => {
  const d = await new Api(request).get<Dashboard>('/dashboard')
  await page.goto('/')
  await expect(page.getByTestId('kpi-open')).toHaveText(money(d.open_value))
  await expect(page.getByTestId('kpi-expected')).toHaveText(money(d.open_expected))
  await expect(page.getByTestId('kpi-won-revenue')).toHaveText(money(d.won_this_month.revenue))
  await expect(page.getByTestId('kpi-won-count')).toHaveText(String(d.won_this_month.count))
  await expect(page.getByTestId('revenue-total')).toHaveText(money(d.revenue_total))
  await expect(page.getByTestId('won-total')).toHaveText(String(d.won_total))
  await expect(page.getByTestId('lost-total')).toHaveText(String(d.lost_total))
  await expect(page.getByTestId('overdue').getByRole('listitem')).toHaveCount(d.overdue.length)
  await expect(page.getByTestId('upcoming').getByRole('listitem')).toHaveCount(d.upcoming.length)
})

test('winning a deal and adding a follow-up change the dashboard', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { stage: 'negotiation', value: 12345 })
  await page.goto('/')
  const before = await api.get<Dashboard>('/dashboard')
  await expect(page.getByTestId('kpi-won-revenue')).toHaveText(money(before.won_this_month.revenue))

  await api.move(deal.id, 'won')
  const text = unique('Send the welcome pack')
  await api.activity({
    deal_id: deal.id,
    description: text,
    follow_up_date: todayIn('America/New_York', 1),
  })
  await page.reload()
  await expect(page.getByTestId('kpi-won-revenue')).toHaveText(money(before.won_this_month.revenue + 12345))
  await expect(page.getByTestId('kpi-won-count')).toHaveText(String(before.won_this_month.count + 1))
  await expect(page.getByTestId('kpi-open')).toHaveText(money(before.open_value - 12345))
  await expect(page.getByTestId('upcoming')).toContainText(text)
  await expect(page.getByRole('list', { name: 'Recent activity' })).toContainText('Moved from Negotiation to Won')
})

test('line, bar and pipeline visuals are present, with "so far" and best month labels', async ({ page, request }) => {
  const d = await new Api(request).get<Dashboard>('/dashboard')
  await page.goto('/')
  const revenue = page.getByTestId('revenue-chart')
  await expect(revenue.locator('.recharts-bar-rectangle')).toHaveCount(12)
  await expect(revenue).toContainText('so far')
  await expect(revenue).toContainText(money(d.months[11].revenue))
  const best = d.months.find((m) => m.month === d.best_month)
  expect(best).toBeDefined()
  await expect(revenue).toContainText(money(best?.revenue ?? 0))
  await expect(revenue).toHaveAttribute('aria-label', /Best month/)
  await expect(page.getByTestId('wonlost-chart').locator('.recharts-bar-rectangle').first()).toBeVisible()
  await expect(page.getByTestId('funnel').locator('.lf-row')).toHaveCount(5)
  await expect(page.getByTestId('funnel')).toContainText('of value moved on')
})

test('recent activity shows 10 entries that link to their records', async ({ page }) => {
  await page.goto('/')
  const items = page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem')
  await expect(items).toHaveCount(10)
  const link = items.first().getByRole('link')
  const name = await textOf(link)
  await link.click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
})
