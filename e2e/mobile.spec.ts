import type { Locator, Page } from '@playwright/test'
import type { Contact, Dashboard } from '../frontend/src/crm/types'
import { Api, boxOf, column, expect, signOut, test, todayIn, unique, watchConsole } from './helpers'

// Every test here runs twice: as a phone at 375 px, and as a tablet at 768 px, both with touch.

const SECTIONS = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline', 'Products']
const TAP_SIZE = 44
const HINT = 'Search organizations, contacts, deals, products, quotes and invoices'

const mainLinks = (page: Page) => page.getByRole('navigation', { name: 'Main' })
const stageButton = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Stage' }).getByRole('button', { name })

async function loaded(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('.loading')).toHaveCount(0)
}

/** Fails if anything makes the page wider than the screen. */
async function expectNoSidewaysScroll(page: Page, where: string) {
  const { page: needed, screen } = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    screen: window.screen.width,
  }))
  expect(needed, `${where} fits the screen`).toBeLessThanOrEqual(screen)
}

async function expectTapSize(items: Locator, where: string) {
  for (const item of await items.all()) {
    const { height } = await boxOf(item)
    expect(height, `${where}: ${await item.textContent()}`).toBeGreaterThanOrEqual(TAP_SIZE)
  }
}

test('no page scrolls sideways, even with long names and large amounts', async ({ page, request }) => {
  const errors = watchConsole(page)
  const api = new Api(request)
  const long = unique('Schleswig-Holsteinische Landwirtschaftsversicherungsgesellschaft International')
  const org = await api.org(long)
  const contact = await api.contact(`${long} buyer`, {
    organization_id: org.id,
    email: `${unique('long'.repeat(12)).replace(' ', '.')}@example.com`,
  })
  const deal = await api.deal(org.id, { name: `${long} renewal`, value: 1144350, main_contact_id: contact.id })
  await api.activity({ deal_id: deal.id, description: long, follow_up_date: todayIn('America/New_York', -1) })

  const paths = [
    ...['/', '/organizations', '/contacts', '/deals', '/pipeline'],
    ...[`/organizations/${org.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`],
  ]
  for (const path of paths) {
    await page.goto(path)
    await loaded(page)
    await expectNoSidewaysScroll(page, path)
  }
  await page.getByRole('button', { name: `Edit ${long} renewal` }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectNoSidewaysScroll(page, 'the deal form')
  await page.keyboard.press('Escape')

  await signOut(page)
  await expectNoSidewaysScroll(page, 'the sign-in screen')
  expect(errors).toEqual([])
})

test('every section can be reached from the header, with controls large enough to tap', async ({ page }) => {
  await page.goto('/')
  for (const section of SECTIONS) {
    await mainLinks(page).getByRole('link', { name: section }).tap()
    await expect(page.getByRole('heading', { name: section, level: 1 })).toBeVisible()
    await loaded(page)
    await expectTapSize(mainLinks(page).getByRole('link'), `${section} links`)
    await expectTapSize(page.locator('button:visible'), `${section} buttons`)
    if (section === 'Pipeline') await expect(stageButton(page, 'New')).toHaveAttribute('aria-pressed', 'true')
  }
})

test('search finds and opens a record', async ({ page, request }) => {
  const org = await new Api(request).org()
  await page.goto('/')
  await loaded(page)
  const box = page.getByRole('combobox', { name: HINT })
  const opener = page.getByRole('button', { name: 'Search' })
  await expect(box.or(opener)).toBeVisible()
  if (await opener.isVisible()) await opener.tap()
  await box.fill(org.name)
  const option = page.getByRole('option', { name: org.name })
  await expect(page.locator('.finder-panel')).toBeInViewport({ ratio: 1 })
  await option.tap()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(org.name)
  await expect(page.getByRole('option')).toHaveCount(0)
})

test('a deal can be added, edited, moved and deleted, and going back keeps the stage', async ({ page, request }) => {
  const org = await new Api(request).org()
  const name = unique('Phone deal')
  await page.goto('/pipeline?stage=qualified')
  await page.getByRole('button', { name: 'Add deal in Qualified' }).tap()
  const form = page.getByRole('dialog')
  await form.getByLabel('Name').fill(name)
  await form.getByLabel('Organization').selectOption({ label: org.name })
  await form.getByLabel('Value in US dollars').fill('2500')
  await form.getByRole('button', { name: 'Save' }).tap()
  const card = column(page, 'Qualified').getByRole('article', { name })
  await expect(card).toContainText('$2,500')

  await card.getByText('Details').tap()
  await expect(card).toContainText('Next follow-up')
  await card.getByRole('button', { name: `Move to another stage: ${name}` }).tap()
  await page.getByRole('menuitem', { name: 'Proposal' }).tap()
  await expect(page.getByText(`${name} moved to Proposal.`)).toBeVisible()
  await expect(card).toHaveCount(0)

  await stageButton(page, 'Proposal').tap()
  await column(page, 'Proposal').getByRole('link', { name }).tap()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name)
  await page.goBack()
  await expect(stageButton(page, 'Proposal')).toHaveAttribute('aria-pressed', 'true')
  await column(page, 'Proposal').getByRole('link', { name }).tap()

  await page.getByRole('button', { name: `Edit ${name}` }).tap()
  await form.getByLabel('Value in US dollars').fill('1144350')
  await form.getByRole('button', { name: 'Save' }).tap()
  await expect(page.locator('.details')).toContainText('$1,144,350')
  await page.getByRole('button', { name: `Delete ${name}` }).tap()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).tap()
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name })).toHaveCount(0)
})

test('a long stage scrolls with the page', async ({ page, request }) => {
  const api = new Api(request)
  const org = await api.org()
  for (let i = 0; i < 8; i++) await api.deal(org.id)
  await page.goto('/pipeline?stage=new')
  const card = page.getByRole('article').first()
  await expect(card).toHaveCSS('touch-action', 'auto')
  await page.getByRole('article').last().scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await expect(mainLinks(page).getByRole('link', { name: 'Pipeline' })).toBeInViewport({ ratio: 1 })
})

test('a list is sorted, and an item opens its record', async ({ page, request }) => {
  const contacts = await new Api(request).get<Contact[]>('/contacts')
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Sort descending' }).tap()
  const first = page.getByRole('list', { name: 'List of contacts' }).getByRole('listitem').first()
  await expect(first.getByRole('link')).toHaveText(contacts[contacts.length - 1].name)
  // Anywhere on the item works, not only the name.
  await first.locator('.sub').last().tap({ force: true })
  await expect(page.getByRole('heading', { level: 1 })).toContainText(contacts[contacts.length - 1].name)
})

test('a follow-up can be marked done from the Dashboard', async ({ page, request }) => {
  const api = new Api(request)
  const contact = await api.contact()
  const text = unique('Ring back')
  await api.activity({ contact_id: contact.id, description: text, follow_up_date: todayIn('America/New_York', 1) })
  await page.goto('/')
  await page.getByRole('checkbox', { name: `Mark done: ${text}` }).tap()
  await expect(page.getByTestId('upcoming')).not.toContainText(text)
  const { upcoming } = await api.get<Dashboard>('/dashboard')
  expect(upcoming.map((e) => e.description)).not.toContain(text)
})

test('the date shows once: beside the Dashboard title on a phone, in the header on a tablet', async ({ page }) => {
  await page.goto('/')
  await loaded(page)
  await expect(page.locator('time.today')).toHaveCount(1)
  const isPhone = (page.viewportSize()?.width ?? 0) < 768
  await expect(page.locator(isPhone ? '.page-h .today' : '.topbar .today')).toBeVisible()
})

test('the search shortcut is not shown on a device with only a touch screen', async ({ page }) => {
  await page.goto('/')
  await loaded(page)
  await expect(page.locator('.finder-keys')).toBeHidden()
})
