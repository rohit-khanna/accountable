import { Api, expect, tabTo, test, unique } from './helpers'

const HINT = 'Search organizations, contacts and deals'

test('finds each kind by part of a name, in any case, from any page', async ({ page, request }) => {
  const api = new Api(request)
  const tag = unique('Éclair')
  const org = await api.org(`${tag} Bakery`)
  const jane = await api.contact(`Jane ${tag}`, { organization_id: org.id })
  const deal = await api.deal(org.id, { name: `${tag} renewal` })
  const box = page.getByRole('combobox', { name: HINT })
  const text = tag.slice(1).toUpperCase()

  for (const [from, record] of [
    ['/', org],
    ['/pipeline', jane],
    [`/contacts/${jane.id}`, deal],
  ] as const) {
    await page.goto(from)
    await box.fill(` ${text} `)
    await expect(page.getByRole('option')).toHaveCount(3)
    await expect(page.getByRole('group', { name: 'Deals' }).getByRole('option')).toContainText('New')
    await page.locator('.finder-name').getByText(record.name, { exact: true }).click()
    await expect(page.getByRole('heading', { name: record.name, level: 1 })).toBeVisible()
    await expect(box).toHaveValue('')
    await expect(page.getByRole('listbox')).toHaveCount(0)
  }

  // The accented first letter is matched in the other case too.
  await box.fill(tag.toLowerCase())
  await expect(page.getByRole('option')).toHaveCount(3)
})

test('works with the keyboard only', async ({ page, request }) => {
  const org = await new Api(request).org(unique('Keyboard search'))
  await page.goto('/deals')
  const box = page.getByRole('combobox', { name: HINT })
  await tabTo(page, box)
  await page.keyboard.type(org.name.toLowerCase())
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: org.name, level: 1 })).toBeVisible()
})

test('says when nothing matches', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('combobox', { name: HINT }).fill('no such name')
  await expect(page.getByText('Nothing matches "no such name".').first()).toBeVisible()
})
