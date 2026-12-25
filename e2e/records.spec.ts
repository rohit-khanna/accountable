import type { Page } from '@playwright/test'
import type { Deal } from '../frontend/src/crm/types'
import { Api, expect, test, todayIn, unique } from './helpers'

const rows = (page: Page) => page.locator('table.data tbody tr')
const row = (page: Page, name: string) => rows(page).filter({ hasText: name })
const dialog = (page: Page) => page.getByRole('dialog')

test.describe('organizations', () => {
  test('add, search, sort, edit and delete; changes stay after reload', async ({ page }) => {
    const name = unique('Zeta Labs')
    await page.goto('/organizations')
    await expect(page.locator('table.data thead th')).toHaveText([
      'Name',
      'Type',
      'Industry',
      'Website',
      'Time zone',
      'Contacts',
      'Open deals',
      'Actions',
    ])

    await page.getByRole('button', { name: 'Add organization' }).click()
    await dialog(page).getByLabel('Name').fill(name)
    await dialog(page).getByLabel('Industry').fill('Biotech')
    await dialog(page).getByLabel('Time zone').selectOption({ label: 'Tokyo' })
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(dialog(page)).toHaveCount(0)

    await page.getByRole('searchbox').fill(name.toUpperCase())
    await expect(rows(page)).toHaveCount(1)
    await expect(row(page, name)).toContainText('Tokyo')
    await page.reload()
    await page.getByRole('searchbox').fill(name)
    await expect(rows(page)).toHaveCount(1)

    await page.getByRole('button', { name: `Edit ${name}` }).click()
    await dialog(page).getByLabel('Industry').fill('Software')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await page.reload()
    await page.getByRole('searchbox').fill(name)
    await expect(row(page, name)).toContainText('Software')

    await page.getByRole('button', { name: `Delete ${name}` }).click()
    await expect(page.getByRole('alertdialog')).toContainText(`Delete ${name}?`)
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByRole('status')).toContainText('Nothing matches your search')
    await page.reload()
    await page.getByRole('searchbox').fill(name)
    await expect(rows(page)).toHaveCount(0)
  })

  test('sort by a heading, ascending then descending', async ({ page }) => {
    await page.goto('/organizations')
    const header = page.getByRole('columnheader', { name: 'Name' })
    await header.getByRole('button').click()
    await expect(header).toHaveAttribute('aria-sort', 'ascending')
    const up = await rows(page).locator('td:first-child').allTextContents()
    expect(up).toEqual([...up].sort((a, b) => a.localeCompare(b)))
    await header.getByRole('button').click()
    await expect(header).toHaveAttribute('aria-sort', 'descending')
    const down = await rows(page).locator('td:first-child').allTextContents()
    expect(down).toEqual([...up].reverse())
  })

  test('duplicate names are refused, ignoring case and spaces', async ({ page, request }) => {
    const name = unique('Dup Co')
    await new Api(request).org(name)
    await page.goto('/organizations')
    await page.getByRole('button', { name: 'Add organization' }).click()
    await dialog(page).getByLabel('Name').fill(`  ${name.toLowerCase()} `)
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(dialog(page)).toContainText(`An organization called ${name} already exists.`)
  })

  test('delete says what happens, with counts, and adds the entries', async ({ page, request }) => {
    const api = new Api(request)
    const org = await api.org()
    const jane = await api.contact(unique('Jane'), { organization_id: org.id })
    await api.contact(unique('Tom'), { organization_id: org.id })
    const deal = await api.deal(org.id)
    await api.activity({ deal_id: deal.id })
    await api.activity({ deal_id: deal.id })

    await page.goto(`/organizations/${org.id}`)
    await page.getByRole('button', { name: `Delete ${org.name}` }).click()
    await expect(page.getByRole('alertdialog')).toContainText(
      'Its 2 contacts stay but lose their organization. Its 1 deal and their 2 activities are deleted.',
    )
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(page).toHaveURL(/\/organizations$/)

    await page.goto(`/contacts/${jane.id}`)
    await expect(page.getByRole('list', { name: 'Timeline' })).toContainText(`Organization ${org.name} was deleted`)
    await expect(page.locator('.details')).toContainText('Not set')
    expect((await request.get(`/api/deals/${deal.id}`)).status()).toBe(404)
  })

  test('the organization page shows its contacts, deals and combined timeline', async ({ page, request }) => {
    const api = new Api(request)
    const org = await api.org()
    const jane = await api.contact(unique('Jane'), { organization_id: org.id })
    const deal = await api.deal(org.id)
    const a = await api.activity({ contact_id: jane.id, description: unique('On contact') })
    const b = await api.activity({ deal_id: deal.id, description: unique('On deal') })
    await page.goto(`/organizations/${org.id}`)
    await expect(page.getByRole('list', { name: 'Contacts' })).toContainText(jane.name)
    await expect(page.getByRole('list', { name: 'Deals' })).toContainText(deal.name)
    const timeline = page.getByRole('list', { name: 'Timeline' })
    await expect(timeline.getByRole('listitem')).toHaveCount(2)
    await expect(timeline.getByRole('listitem').first()).toContainText(b.description)
    await expect(timeline.getByRole('listitem').nth(1)).toContainText(a.description)
    await expect(timeline.getByRole('button')).toHaveCount(0) // read-only
  })
})

test.describe('contacts', () => {
  test('add, search, edit and delete', async ({ page, request }) => {
    const org = await new Api(request).org()
    const name = unique('Priya Nair')
    await page.goto('/contacts')
    await expect(page.locator('table.data thead th')).toHaveText([
      'Name',
      'Status',
      'Organization',
      'Job title',
      'Email',
      'Phone',
      'Actions',
    ])
    await page.getByRole('button', { name: 'Add contact' }).click()
    await dialog(page).getByLabel('Name').fill(name)
    await dialog(page)
      .getByLabel('Email')
      .fill(`${name.replace(/ /g, '.')}@example.com`)
    await dialog(page).getByLabel('Organization').selectOption({ label: org.name })
    await dialog(page).getByLabel('Status').selectOption('qualified')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(dialog(page)).toHaveCount(0)
    await page.reload()
    await page.getByRole('searchbox').fill(name)
    await expect(row(page, name)).toContainText('Qualified')
    await expect(row(page, name)).toContainText(org.name)

    await page.getByRole('button', { name: `Edit ${name}` }).click()
    await dialog(page).getByLabel('Job title').fill('Buyer')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(row(page, name)).toContainText('Buyer')

    await page.getByRole('button', { name: `Delete ${name}` }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(rows(page)).toHaveCount(0)
  })

  test('status filter works with search', async ({ page, request }) => {
    const api = new Api(request)
    const tag = unique('Filter')
    await api.contact(`${tag} Lead`, { status: 'lead' })
    await api.contact(`${tag} Customer`, { status: 'customer' })
    await page.goto('/contacts')
    await page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: 'Customer' }).click()
    const statuses = await rows(page).locator('td:nth-child(2)').allTextContents()
    expect(statuses.length).toBeGreaterThan(0)
    expect(new Set(statuses)).toEqual(new Set(['Customer']))
    await page.getByRole('searchbox').fill(tag)
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page)).toContainText(`${tag} Customer`)
    await page.getByRole('button', { name: 'All', exact: true }).click()
    await expect(rows(page)).toHaveCount(2)
  })

  test('duplicate emails are refused and status cannot move back', async ({ page, request }) => {
    const api = new Api(request)
    const email = `${unique('dup').replace(/ /g, '')}@example.com`
    const customer = await api.contact(unique('Ana'), { email, status: 'customer' })
    await page.goto('/contacts')
    await page.getByRole('button', { name: 'Add contact' }).click()
    await dialog(page).getByLabel('Name').fill('Someone')
    await dialog(page).getByLabel('Email').fill(email.toUpperCase())
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(dialog(page)).toContainText(`A contact with the email ${email} already exists.`)
    await dialog(page).getByRole('button', { name: 'Cancel' }).click()

    await page.getByRole('searchbox').fill(customer.name)
    await page.getByRole('button', { name: `Edit ${customer.name}` }).click()
    await expect(dialog(page).getByLabel('Status').locator('option')).toHaveText(['Customer'])
  })

  test('delete says what happens to their deals and activities', async ({ page, request }) => {
    const api = new Api(request)
    const org = await api.org()
    const jane = await api.contact(unique('Jane'), { organization_id: org.id })
    const d1 = await api.deal(org.id, { main_contact_id: jane.id })
    await api.deal(org.id, { main_contact_id: jane.id })
    await api.activity({ contact_id: jane.id })
    await page.goto(`/contacts/${jane.id}`)
    await expect(page.getByRole('list', { name: 'Deals' }).getByRole('listitem')).toHaveCount(2)
    await page.getByRole('button', { name: `Delete ${jane.name}` }).click()
    await expect(page.getByRole('alertdialog')).toContainText(
      '2 deals stay, with no main contact. Their 1 activity is deleted.',
    )
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await page.goto(`/deals/${d1.id}`)
    await expect(page.getByRole('list', { name: 'Timeline' })).toContainText(`Main contact ${jane.name} was deleted`)
  })
})

test.describe('deals', () => {
  test('add, search, edit and delete', async ({ page, request }) => {
    const org = await new Api(request).org()
    const name = unique('Fleet upgrade')
    await page.goto('/deals')
    await expect(page.locator('table.data thead th')).toHaveText([
      'Name',
      'Organization',
      'Stage',
      'Value',
      'Probability',
      'Expected revenue',
      'Planned close date',
      'Main contact',
      'Actions',
    ])
    await page.getByRole('button', { name: 'Add deal' }).click()
    await dialog(page).getByLabel('Name').fill(name)
    await dialog(page).getByLabel('Organization').selectOption({ label: org.name })
    await dialog(page).getByLabel('Stage').selectOption('proposal')
    await expect(dialog(page).getByLabel('Probability')).toHaveValue('40')
    await dialog(page).getByLabel('Value').fill('12500')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(dialog(page)).toHaveCount(0)
    await page.reload()
    await page.getByRole('searchbox').fill(name)
    await expect(row(page, name)).toContainText('$12,500')
    await expect(row(page, name)).toContainText('40%')
    await expect(row(page, name)).toContainText('$5,000')

    await page.getByRole('button', { name: `Edit ${name}` }).click()
    await dialog(page).getByLabel('Value').fill('20000')
    await dialog(page).getByRole('button', { name: 'Save' }).click()
    await expect(row(page, name)).toContainText('$20,000')

    await page.getByRole('button', { name: `Delete ${name}` }).click()
    await expect(page.getByRole('alertdialog')).toContainText('Its 0 activities are deleted.')
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(rows(page)).toHaveCount(0)
  })

  test('main contact from another organization shows a warning', async ({ page, request }) => {
    const api = new Api(request)
    const acme = await api.org(unique('Acme'))
    const globex = await api.org(unique('Globex'))
    const jane = await api.contact(unique('Jane'), { organization_id: globex.id })
    await page.goto('/deals')
    await page.getByRole('button', { name: 'Add deal' }).click()
    await dialog(page).getByLabel('Organization').selectOption({ label: acme.name })
    await dialog(page)
      .getByLabel('Main contact')
      .selectOption({ label: `${jane.name}, ${globex.name}` })
    await expect(dialog(page)).toContainText(`${jane.name} works at ${globex.name}, not ${acme.name}.`)
  })

  test('late deals show the "Late" tag in the table and on the deal page', async ({ page, request }) => {
    const api = new Api(request)
    const org = await api.org()
    const late = await api.deal(org.id, {
      stage: 'proposal',
      planned_close_date: todayIn('America/New_York', -3),
    })
    await page.goto('/deals')
    await page.getByRole('searchbox').fill(late.name)
    await expect(row(page, late.name).getByText('Late', { exact: true })).toBeVisible()
    await row(page, late.name).getByRole('link', { name: late.name }).click()
    await expect(page.getByText('Late', { exact: true }).first()).toBeVisible()
  })

  test('the deal page shows a "Reopened from" link', async ({ page, request }) => {
    const api = new Api(request)
    const org = await api.org()
    const won = await api.deal(org.id, { stage: 'won' })
    const reopened = await api.call<Deal>('post', `/deals/${won.id}/reopen`, { stage: 'new' })
    await page.goto(`/deals/${reopened.id}`)
    await page.locator('.details').getByRole('link', { name: won.name }).click()
    await expect(page).toHaveURL(new RegExp(`/deals/${won.id}$`))
  })
})
