import type { Browser, Page } from '@playwright/test'
import { Api, card, column, drag, expect, requestAs, signInAs, test, todayIn, unique } from './helpers'

/** The stand-in for Supabase Auth gives this person the read-only role, as Supabase keeps it in app_metadata. */
const READ_ONLY_EMAIL = 'readonly@example.com'
const SEARCH = 'Search organizations, contacts, deals, products, quotes and invoices'

/** A browser signed in as the read-only person, on the dashboard. */
async function readOnlyPage(browser: Browser, baseURL?: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, storageState: undefined })
  const page = await context.newPage()
  await page.goto('/')
  await signInAs(page, READ_ONLY_EMAIL)
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  return page
}

/** Waits for the record's name on its page, so the buttons have had the chance to draw. */
async function openRecord(page: Page, path: string, name: string) {
  await page.goto(path)
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
}

test('a read-only person sees records with no buttons that change them', async ({ browser, baseURL, request }) => {
  const api = new Api(request)
  const org = await api.org(unique('Viewable'))
  const contact = await api.contact(unique('Viewer contact'), { organization_id: org.id })
  const deal = await api.deal(org.id, { name: unique('Viewable deal'), main_contact_id: contact.id })
  const followUp = unique('Call them back')
  await api.activity({ deal_id: deal.id, description: followUp, follow_up_date: todayIn('America/New_York', 1) })
  const page = await readOnlyPage(browser, baseURL)

  // The dashboard: the note, and follow-ups with no box to tick.
  await expect(page.getByRole('banner').getByText('Read-only')).toBeVisible()
  await expect(page.getByTestId('upcoming')).toContainText(followUp)
  await expect(page.getByRole('checkbox', { name: `Mark done: ${followUp}` })).toHaveCount(0)

  // A table: the row shows, with no Add, Edit or Delete.
  await page.goto('/organizations')
  await page.getByPlaceholder('Search organizations').fill(org.name)
  await expect(page.getByRole('cell', { name: org.name })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Add organization' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Edit ${org.name}` })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Delete ${org.name}` })).toHaveCount(0)

  // Record pages.
  await openRecord(page, `/organizations/${org.id}`, org.name)
  await expect(page.getByRole('link', { name: contact.name })).toBeVisible()
  for (const name of [`Edit ${org.name}`, `Delete ${org.name}`, 'Add contact', 'Add deal']) {
    await expect(page.getByRole('button', { name })).toHaveCount(0)
  }
  await openRecord(page, `/contacts/${contact.id}`, contact.name)
  await expect(page.getByRole('button', { name: 'Log activity' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Add deal' })).toHaveCount(0)
  await openRecord(page, `/deals/${deal.id}`, deal.name)
  await expect(page.getByText(followUp)).toBeVisible()
  for (const name of [`Edit ${deal.name}`, `Delete ${deal.name}`, 'Log activity']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  await expect(page.getByRole('button', { name: `Edit call: ${followUp}` })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Delete call: ${followUp}` })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'New quote' })).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: 'Done' })).toHaveCount(0)

  // Search in the top bar still finds and opens a record.
  await page.getByRole('combobox', { name: SEARCH }).fill(org.name)
  await page.locator('.finder-name').getByText(org.name, { exact: true }).click()
  await expect(page.getByRole('heading', { name: org.name, level: 1 })).toBeVisible()

  // On a phone the note still shows.
  await page.setViewportSize({ width: 375, height: 667 })
  await expect(page.getByRole('banner').getByText('Read-only')).toBeVisible()
  await page.context().close()
})

test('a read-only person cannot add or move deals on the pipeline', async ({ browser, baseURL, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const deal = await api.deal(org.id, { name: unique('Fixed deal'), stage: 'new' })
  const page = await readOnlyPage(browser, baseURL)
  await page.goto('/pipeline')
  await expect(card(page, deal.name)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Add deal/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Move ${deal.name}` })).toHaveCount(0)

  await drag(page, card(page, deal.name), column(page, 'Qualified'))
  await expect(column(page, 'New').locator('article.card', { hasText: deal.name })).toBeVisible()
  expect((await api.get<{ stage: string }>(`/deals/${deal.id}`)).stage).toBe('new')
  await page.context().close()
})

test('a read-only person sees drafts as documents, downloads PDFs and sees settings as text', async ({
  browser,
  baseURL,
  request,
}) => {
  const api = new Api(request)
  const org = await api.org()
  const open = await api.deal(org.id, { stage: 'negotiation' })
  const won = await api.deal(org.id, { stage: 'won' })
  const product = await api.call<{ id: number; name: string; price_cents: number }>('post', '/products', {
    name: unique('Viewer product'),
    price_cents: 12_000,
  })
  const line = { product_id: product.id, quantity: 1, name: product.name, unit_price_cents: product.price_cents }
  const quote = await api.call<{ id: number; number: string }>('post', '/quotes', { deal_id: open.id, lines: [line] })
  const invoice = await api.call<{ id: number }>('post', '/invoices', { deal_id: won.id })
  const page = await readOnlyPage(browser, baseURL)

  await openRecord(page, `/quotes/${quote.id}`, quote.number)
  await expect(page.getByText(product.name).first()).toBeVisible()
  for (const name of ['Save', 'Mark sent', 'Mark declined', 'Copy']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download PDF' }).click()
  expect((await download).suggestedFilename()).toBe(`${quote.number}.pdf`)

  await page.goto(`/deals/${open.id}/quotes/new`)
  await expect(page.getByText('This account is read-only.')).toBeVisible()

  await openRecord(page, `/invoices/${invoice.id}`, 'Draft invoice')
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeVisible()
  await expect(page.getByRole('form', { name: 'Draft invoice' })).toHaveCount(0)
  for (const name of ['Save', 'Issue', 'Delete']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  await openRecord(page, `/deals/${won.id}`, won.name)
  await expect(page.getByTestId('deal-invoiced')).toBeVisible()
  await expect(page.getByRole('button', { name: 'New invoice' })).toHaveCount(0)

  await page.goto('/settings')
  await expect(page.getByText('Company name')).toBeVisible()
  await expect(page.getByText('Accent color')).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Upload a logo' })).toHaveCount(0)

  for (const [path, add] of [
    ['/products', 'Add product'],
    ['/bills', 'Add bill'],
  ]) {
    await page.goto(path)
    await expect(page.getByRole('row').nth(1)).toBeVisible()
    await expect(page.getByRole('button', { name: add })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^(Edit|Archive|Mark paid) / })).toHaveCount(0)
  }
  await page.context().close()
})

test('the backend refuses a change from a read-only person', async ({ playwright, baseURL }) => {
  const reader = await requestAs(playwright, READ_ONLY_EMAIL, baseURL)
  expect((await reader.get('/api/organizations')).ok()).toBeTruthy()
  const refused = await reader.post('/api/organizations', { data: { name: unique('Not allowed') } })
  expect(refused.status()).toBe(403)
  expect((await refused.json()).detail).toBe('This account is read-only.')
  await reader.dispose()
})
