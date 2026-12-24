import type { Page } from '@playwright/test'
import type { DealDetail } from '../frontend/src/crm/types'
import { Api, column, drag, expect, test, todayIn, unique } from './helpers'

const timeline = (page: Page) => page.getByRole('list', { name: 'Timeline' })
const entries = (page: Page) => timeline(page).getByRole('listitem')

async function logActivity(page: Page, kind: string, description: string, followUp?: string) {
  await page.getByRole('button', { name: 'Log activity' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel(/When it happened/)).not.toHaveValue('')
  await dialog.getByLabel('Type').selectOption(kind)
  await dialog.getByLabel('Description').fill(description)
  if (followUp) await dialog.getByLabel('Follow-up date').fill(followUp)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toHaveCount(0)
}

test('log an activity with a follow-up on a contact; newest first', async ({ page, request }) => {
  const api = new Api(request)
  const jane = await api.contact()
  await api.activity({
    contact_id: jane.id,
    description: 'Older call',
    happened_at: '2026-01-05T10:00:00Z',
  })
  await page.goto(`/contacts/${jane.id}`)
  const text = unique('Asked for a quote')
  await logActivity(page, 'note', text, todayIn('America/New_York', 3))
  await expect(entries(page).first()).toContainText(text)
  await expect(entries(page).first()).toContainText(/Follow-up \w+ \d+, \d{4} E[SD]T/)
  await expect(entries(page).nth(1)).toContainText('Older call')
  await page.reload()
  await expect(entries(page).first()).toContainText(text)
})

test('an activity on a deal shows on its main contact; edit and delete it', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const jane = await api.contact(unique('Jane'), { organization_id: org.id })
  const deal = await api.deal(org.id, { main_contact_id: jane.id })
  await page.goto(`/deals/${deal.id}`)
  const text = unique('Talked budget')
  await logActivity(page, 'call', text)
  await expect(entries(page).first()).toContainText(text)

  await page.goto(`/contacts/${jane.id}`)
  await expect(entries(page).first()).toContainText(text)
  await expect(entries(page).first().getByRole('link', { name: deal.name })).toBeVisible()

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: `Edit call: ${text}` }).click()
  await page.getByRole('dialog').getByLabel('Description').fill(`${text} again`)
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(entries(page).first()).toContainText(`${text} again`)

  await page.getByRole('button', { name: `Delete call: ${text} again` }).click()
  await expect(page.getByRole('alertdialog')).toContainText(/Delete this call from \w+ \d+, \d{4} E[SD]T\?/)
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(timeline(page)).toHaveCount(0)
})

test('stage changes from drag, menu and form add entries that cannot be edited', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { stage: 'new' })

  await page.goto('/pipeline')
  await drag(page, page.locator('article.card', { hasText: deal.name }), column(page, 'Qualified').locator('.cards'))
  await expect.poll(async () => (await api.get<DealDetail>(`/deals/${deal.id}`)).stage).toBe('qualified')
  await page.getByRole('button', { name: `Move ${deal.name} to another stage` }).click()
  await page.getByRole('menuitem', { name: 'Proposal' }).click()
  await expect.poll(async () => (await api.get<DealDetail>(`/deals/${deal.id}`)).stage).toBe('proposal')

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: `Edit ${deal.name}` }).click()
  await page.getByRole('dialog').getByLabel('Stage').selectOption('negotiation')
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(entries(page)).toHaveText([
    /Moved from Proposal to Negotiation/,
    /Moved from Qualified to Proposal/,
    /Moved from New to Qualified/,
  ])
  await expect(timeline(page).getByRole('button')).toHaveCount(0)
  await expect(timeline(page).getByRole('img', { name: 'App entry' })).toHaveCount(3)
})

test('winning a deal makes its main contact a customer', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const jane = await api.contact(unique('Jane'), { organization_id: org.id, status: 'lead' })
  const deal = await api.deal(org.id, { stage: 'negotiation', main_contact_id: jane.id })
  await page.goto('/pipeline')
  await page.getByRole('button', { name: `Move ${deal.name} to another stage` }).click()
  await page.getByRole('menuitem', { name: 'Won' }).click()
  await expect.poll(async () => (await api.get<DealDetail>(`/deals/${deal.id}`)).stage).toBe('won')
  await page.goto(`/contacts/${jane.id}`)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Customer')
  await expect(entries(page).first()).toContainText(`Became a customer when ${deal.name} was won`)
  await expect(entries(page).first().getByRole('button')).toHaveCount(0)
})

test('reopening from the edit form uses the form values', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const won = await api.deal(org.id, { stage: 'won', value: 1000 })
  await page.goto(`/deals/${won.id}`)
  await page.getByRole('button', { name: `Edit ${won.name}` }).click()
  const dialog = page.getByRole('dialog').first()
  await dialog.getByLabel('Stage').selectOption('proposal')
  await dialog.getByLabel('Value').fill('4500')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reopen as a new deal' }).click()
  await expect(page).not.toHaveURL(new RegExp(`/deals/${won.id}$`))
  await expect(page.locator('.details')).toContainText('$4,500')
  await expect(page.locator('.details')).toContainText('40%')
  await expect(entries(page).first()).toContainText(`Reopened from ${won.name}`)
  expect((await api.get<DealDetail>(`/deals/${won.id}`)).value).toBe(1000)
})

test('a follow-up shows on the dashboard and can be marked done there', async ({ page, request }) => {
  const api = new Api(request)
  const jane = await api.contact()
  const text = unique('Call back about pricing')
  await api.activity({
    contact_id: jane.id,
    description: text,
    follow_up_date: todayIn('America/New_York', 2),
  })
  await page.goto('/')
  const upcoming = page.getByTestId('upcoming')
  await expect(upcoming).toContainText(text)
  await upcoming.getByRole('checkbox', { name: `Mark done: ${text}` }).check()
  await expect(upcoming).not.toContainText(text)
  await page.goto(`/contacts/${jane.id}`)
  await expect(entries(page).first().getByRole('checkbox', { name: 'Done' })).toBeChecked()
})

test('an overdue follow-up shows the "Overdue" tag on the timeline and the dashboard', async ({ page, request }) => {
  const api = new Api(request)
  const jane = await api.contact()
  const text = unique('Send the contract')
  await api.activity({
    contact_id: jane.id,
    description: text,
    follow_up_date: todayIn('America/New_York', -2),
    happened_at: new Date(Date.now() - 5 * 86_400_000).toISOString(),
  })
  await page.goto('/')
  await expect(
    page.getByTestId('overdue').getByRole('listitem').filter({ hasText: text }).getByText('Overdue'),
  ).toBeVisible()
  await page.goto(`/contacts/${jane.id}`)
  await expect(entries(page).first().getByText('Overdue', { exact: true })).toBeVisible()
  await entries(page).first().getByRole('checkbox', { name: 'Done' }).check()
  await expect(entries(page).first().getByText('Overdue', { exact: true })).toHaveCount(0)
})
