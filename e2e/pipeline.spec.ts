import type { Page } from '@playwright/test'
import type { Deal, DealDetail } from '../frontend/src/crm/types'
import { Api, boxOf, card, cardsIn, column, drag, expect, money, test, textOf, todayIn, unique } from './helpers'

const cards = (page: Page, stage: string) => column(page, stage).locator('.cards')
const amount = async (page: Page, testid: string) =>
  Number((await textOf(page.getByTestId(testid))).replace(/[$,]/g, ''))

test('six columns in order', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.locator('.col-h h2')).toHaveText(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
})

test('dragging to another column changes stage and probability; totals update at once', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { stage: 'new', value: 10000 })
  await page.goto('/pipeline')
  const before = {
    value: await amount(page, 'total-proposal'),
    expected: await amount(page, 'expected-proposal'),
    board: await amount(page, 'board-expected'),
    boardValue: await amount(page, 'board-value'),
  }
  await expect(card(page, deal.name)).toContainText('5%')

  await drag(page, card(page, deal.name), cards(page, 'Proposal'))
  // Figures change as soon as the card is dropped.
  await expect(page.getByTestId('total-proposal')).toHaveText(money(before.value + 10000))
  await expect(page.getByTestId('expected-proposal')).toHaveText(money(before.expected + 4000))
  await expect(page.getByTestId('board-expected')).toHaveText(money(before.board - 500 + 4000))
  await expect(page.getByTestId('board-value')).toHaveText(money(before.boardValue))
  await expect(column(page, 'Proposal').locator('article.card', { hasText: deal.name })).toContainText('40%')

  await page.goto('/deals')
  await page.getByRole('searchbox').fill(deal.name)
  const row = page.locator('table.data tbody tr')
  await expect(row).toContainText('Proposal')
  await expect(row).toContainText('40%')
})

test('a card dropped higher in its own column stays there after reload', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const a = await api.deal(org.id, { stage: 'negotiation', name: unique('Alpha') })
  const b = await api.deal(org.id, { stage: 'negotiation', name: unique('Bravo') })
  await page.goto('/pipeline')
  expect((await cardsIn(page, 'Negotiation')).slice(0, 2)).toEqual([b.name, a.name])
  await drag(page, card(page, a.name), card(page, b.name), 8)
  await expect.poll(async () => (await cardsIn(page, 'Negotiation')).slice(0, 2)).toEqual([a.name, b.name])
  await expect.poll(async () => (await api.get<DealDetail>(`/deals/${a.id}`)).position).toBe(0)
  await page.reload()
  expect((await cardsIn(page, 'Negotiation')).slice(0, 2)).toEqual([a.name, b.name])
})

test('a card dropped lower in another column stays there after reload', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { stage: 'new' })
  await page.goto('/pipeline')
  const target = column(page, 'Qualified').locator('article.card').nth(1)
  await drag(page, card(page, deal.name), target, 30)
  await expect.poll(async () => (await api.get<DealDetail>(`/deals/${deal.id}`)).stage).toBe('qualified')
  const place = (await cardsIn(page, 'Qualified')).indexOf(deal.name)
  expect(place).toBeGreaterThan(0)
  await page.reload()
  expect((await cardsIn(page, 'Qualified')).indexOf(deal.name)).toBe(place)
})

test('add a deal in a column, at that stage, at the top', async ({ page, request }) => {
  const org = await new Api(request).org()
  const name = unique('Column deal')
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal in Qualified' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Stage')).toHaveValue('qualified')
  await expect(dialog.getByLabel('Probability')).toHaveValue('20')
  await dialog.getByLabel('Name').fill(name)
  await dialog.getByLabel('Organization').selectOption({ label: org.name })
  await dialog.getByLabel('Value').fill('7000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect.poll(async () => (await cardsIn(page, 'Qualified'))[0]).toBe(name)
})

test('cards show their details, a days-in-stage chip and a late chip', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org(unique('Card Org'), { time_zone: 'America/Chicago' })
  const jane = await api.contact(unique('Jane'), { organization_id: org.id })
  const late = await api.deal(org.id, {
    stage: 'proposal',
    value: 28000,
    main_contact_id: jane.id,
    planned_close_date: todayIn('America/Chicago', -5),
  })
  await page.goto('/pipeline')
  const c = card(page, late.name)
  await expect(c).toContainText(org.name)
  await expect(c).toContainText('$28,000')
  await expect(c).toContainText('40%')
  await expect(c).toContainText(/Close \w+ \d+, \d{4} C[SD]T/)
  await expect(c).toContainText(jane.name)
  await expect(c).toContainText('0 days in stage')
  await expect(c.getByText('Late', { exact: true })).toBeVisible()
})

test('card menu moves the deal to the top of the new column', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { stage: 'new' })
  await page.goto('/pipeline')
  await page.getByRole('button', { name: `Move ${deal.name} to another stage` }).click()
  await expect(page.getByRole('menuitem')).toHaveText(['Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
  await page.getByRole('menuitem', { name: 'Negotiation' }).click()
  await expect.poll(async () => (await cardsIn(page, 'Negotiation'))[0]).toBe(deal.name)
  await expect(column(page, 'Negotiation').locator('article.card').first()).toContainText('70%')
})

test('reopening a Won deal asks first; cancel changes nothing; confirm creates a linked deal', async ({
  page,
  request,
}) => {
  const api = new Api(request)
  const org = await api.org()
  const won = await api.deal(org.id, { stage: 'won' })
  const before = (await api.get<Deal[]>('/deals')).length
  await page.goto('/pipeline')

  await drag(page, card(page, won.name), cards(page, 'New'))
  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toContainText(
    `${won.name} is Won. Reopening it creates a new deal at New and leaves this one as it is.`,
  )
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(confirm).toBeHidden()
  await expect(column(page, 'Won').locator('article.card', { hasText: won.name })).toHaveCount(1)
  await expect(column(page, 'New').locator('article.card', { hasText: won.name })).toHaveCount(0)
  expect((await api.get<Deal[]>('/deals')).length).toBe(before)

  await drag(page, card(page, won.name), cards(page, 'New'))
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reopen as a new deal' }).click()
  await expect.poll(async () => (await cardsIn(page, 'New'))[0]).toBe(won.name)
  const top = column(page, 'New').locator('article.card').first()
  await expect(top).toContainText(`Reopened from ${won.name}`)
  await expect(top).toContainText('5%')
  await expect(column(page, 'Won').locator('article.card', { hasText: won.name })).toHaveCount(1)
  expect((await api.get<DealDetail>(`/deals/${won.id}`)).stage).toBe('won')
})

test('Won to Lost is refused with a message, and the card goes back', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const won = await api.deal(org.id, { stage: 'won' })
  await page.goto('/pipeline')
  await drag(page, card(page, won.name), cards(page, 'Lost'))
  await expect(page.locator('.toast')).toContainText("A Won deal can't move to Lost.")
  await expect(column(page, 'Won').locator('article.card', { hasText: won.name })).toHaveCount(1)
  await expect(column(page, 'Lost').locator('article.card', { hasText: won.name })).toHaveCount(0)
  expect((await api.get<DealDetail>(`/deals/${won.id}`)).stage).toBe('won')
  // The card menu does not offer it.
  await page.getByRole('button', { name: `Move ${won.name} to another stage` }).click()
  await expect(page.getByRole('menuitem')).toHaveText(['New', 'Qualified', 'Proposal', 'Negotiation'])
})

test('Won and Lost totals are not counted in the board totals', async ({ page }) => {
  await page.goto('/pipeline')
  const open = ['new', 'qualified', 'proposal', 'negotiation']
  let sum = 0
  for (const s of open) sum += await amount(page, `total-${s}`)
  expect(await amount(page, 'board-value')).toBe(sum)
  await expect(page.locator('.ptop .note')).toContainText('Won and Lost are not in these totals.')
})

test('hovering or focusing a card opens the details panel, to the left in Won and Lost', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const jane = await api.contact(unique('Jane'), { organization_id: org.id, job_title: 'Buyer' })
  const open = await api.deal(org.id, { stage: 'new', value: 32000, main_contact_id: jane.id })
  await api.activity({
    deal_id: open.id,
    kind: 'email',
    follow_up_date: todayIn('America/New_York', -1),
    description: unique('Send the quote'),
  })
  const won = await api.deal(org.id, { stage: 'won' })
  await page.goto('/pipeline')

  await card(page, open.name).hover()
  const panel = page.getByRole('tooltip', { name: `Details for ${open.name}` })
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAttribute('data-side', 'right')
  await expect(panel).toContainText('$1,600')
  await expect(panel).toContainText('$32,000 at 5%')
  await expect(panel).toContainText('Buyer')
  await expect(panel).toContainText('Email,')
  await expect(panel).toContainText('Overdue')
  const panelBox = await boxOf(panel)
  const cardBox = await boxOf(card(page, open.name))
  expect(panelBox.x).toBeGreaterThan(cardBox.x + cardBox.width - 1)

  await page.mouse.move(5, 5)
  await expect(panel).toHaveCount(0)

  await card(page, won.name).locator('a.c-name').focus()
  const wonPanel = page.getByRole('tooltip', { name: `Details for ${won.name}` })
  await expect(wonPanel).toBeVisible()
  await expect(wonPanel).toHaveAttribute('data-side', 'left')
  await expect(wonPanel).toContainText('Time to close')
})
