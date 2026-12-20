import type { Page } from '@playwright/test'
import { Api, expect, OTHER_EMAIL, TEST_EMAIL, test, unique } from './helpers'

const dialog = (page: Page) => page.getByRole('dialog')
const addedBy = (page: Page) => page.locator('.details div', { hasText: 'Added by' })

test('each record and entry shows who added it', async ({ page, otherPage, request }) => {
  const api = new Api(request)
  const org = await api.org()
  const jane = await api.contact(unique('Jane'), { organization_id: org.id })
  const deal = await api.deal(org.id)
  for (const path of [`/organizations/${org.id}`, `/contacts/${jane.id}`, `/deals/${deal.id}`]) {
    await otherPage.goto(path)
    await expect(addedBy(otherPage), path).toContainText(TEST_EMAIL)
  }

  // The other person moves the deal: the deal keeps who added it, and the entry is theirs.
  await otherPage.goto('/pipeline')
  await otherPage.getByRole('button', { name: `Move ${deal.name} to another stage` }).click()
  await otherPage.getByRole('menuitem', { name: 'Proposal' }).click()
  await expect.poll(async () => (await api.get<{ stage: string }>(`/deals/${deal.id}`)).stage).toBe('proposal')
  await page.goto(`/deals/${deal.id}`)
  await expect(addedBy(page)).toContainText(TEST_EMAIL)
  await expect(page.getByRole('list', { name: 'Timeline' })).toContainText(`Added by ${OTHER_EMAIL}`)
  await page.goto('/')
  await expect(page.getByRole('list', { name: 'Recent activity' })).toContainText(`Added by ${OTHER_EMAIL}`)
})

test('editing a record someone else has changed warns, and both choices work', async ({ page, otherPage, request }) => {
  const org = await new Api(request).org()
  const industry = (p: Page) => dialog(p).getByLabel('Industry')
  const save = (p: Page) => dialog(p).getByRole('button', { name: 'Save', exact: true }).click()
  const details = page.locator('.details')

  /** Both open the form, then the other person saves first. */
  async function bothEdit(theirs: string, mine: string) {
    for (const p of [page, otherPage]) {
      await p.goto(`/organizations/${org.id}`)
      await p.getByRole('button', { name: `Edit ${org.name}` }).click()
    }
    await industry(otherPage).fill(theirs)
    await save(otherPage)
    await expect(dialog(otherPage)).toHaveCount(0)
    await industry(page).fill(mine)
    await save(page)
    await expect(dialog(page).getByRole('alert')).toContainText('This record has changed since you opened it.')
  }

  await bothEdit('Shipping', 'Farming')
  await dialog(page).getByRole('button', { name: 'Load the latest' }).click()
  await expect(industry(page)).toHaveValue('Shipping')
  await industry(page).fill('Shipping and farming')
  await save(page)
  await expect(dialog(page)).toHaveCount(0)
  await expect(details).toContainText('Shipping and farming')

  await bothEdit('Mining', 'Retail')
  await dialog(page).getByRole('button', { name: 'Save anyway' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(details).toContainText('Retail')
})
