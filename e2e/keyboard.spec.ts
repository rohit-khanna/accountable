import { expect, test } from '@playwright/test'
import { Api, cardsIn, tabTo, todayIn, unique } from './helpers'

test('add a record with the keyboard only', async ({ page }) => {
  const name = unique('Keyboard Co')
  await page.goto('/organizations')
  await tabTo(page, page.getByRole('button', { name: 'Add organization' }))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog').getByLabel('Name')).toBeFocused()
  await page.keyboard.type(name)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('searchbox').fill(name)
  await expect(page.locator('table.data tbody tr')).toHaveCount(1)
})

test('move a deal with the card menu, keyboard only', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { stage: 'new' })
  await page.goto('/pipeline')
  const name = page.locator('article.card', { hasText: deal.name }).locator('a.c-name')
  await tabTo(page, name, 200)
  await expect(page.getByRole('tooltip', { name: `Details for ${deal.name}` })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: `Move ${deal.name} to another stage` })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.type('P') // jump to the item by its first letter
  await expect(page.getByRole('menuitem', { name: 'Proposal' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(async () => (await cardsIn(page, 'Proposal'))[0]).toBe(deal.name)
})

test('confirm a delete dialog with the keyboard; dialogs trap focus, close on Escape and return focus', async ({
  page,
  request,
}) => {
  const org = await new Api(request).org()
  await page.goto('/organizations')
  await page.getByRole('searchbox').fill(org.name)
  const del = page.getByRole('button', { name: `Delete ${org.name}` })
  await tabTo(page, del)
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(del).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('button', { name: 'Delete' })).toBeVisible()
  await tabTo(page, dialog.getByRole('button', { name: 'Delete' }), 6)
  await page.keyboard.press('Enter')
  await expect(page.locator('table.data tbody tr')).toHaveCount(0)
})

test('mark a follow-up done from the dashboard, keyboard only', async ({ page, request }) => {
  const api = new Api(request)
  const jane = await api.contact()
  const text = unique('Keyboard follow-up')
  await api.activity({
    contact_id: jane.id,
    description: text,
    follow_up_date: todayIn('America/New_York'),
  })
  await page.goto('/')
  const box = page.getByRole('checkbox', { name: `Mark done: ${text}` })
  await tabTo(page, box)
  await page.keyboard.press('Space')
  await expect(page.getByTestId('upcoming')).not.toContainText(text)
})

test('a visible focus outline', async ({ page }) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  const outline = await page.evaluate(() =>
    document.activeElement ? getComputedStyle(document.activeElement).outlineStyle : 'none',
  )
  expect(outline).not.toBe('none')
})
