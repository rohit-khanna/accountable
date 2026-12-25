import type { Page } from '@playwright/test'
import { expect, TEST_EMAIL, test, unique } from './helpers'

const field = (page: Page, label: string) => page.getByLabel(label, { exact: false })
// The Documents panel has a Save of its own, so this is the company details' one.
const details = (page: Page) => page.locator('section', { has: page.getByRole('heading', { name: 'Company details' }) })
const save = (page: Page) => details(page).getByRole('button', { name: 'Save' }).click()

/** Opens the page and waits for the settings to fill the form. */
async function openSettings(page: Page) {
  await page.goto('/settings')
  await expect(field(page, 'Company name')).not.toHaveValue('')
}

// One test, because every step changes the team's one set of settings.
test('the team shares one set of settings, with checks and a warning before overwriting', async ({
  page,
  otherPage,
}) => {
  await openSettings(otherPage)

  await page.goto('/')
  await page.getByRole('button', { name: `Menu for ${TEST_EMAIL}` }).click()
  await page.getByRole('menuitem', { name: 'Settings' }).click()
  await expect(page).toHaveURL(/\/settings$/)
  await expect(field(page, 'Company name')).not.toHaveValue('')
  const name = unique('Lumen Works')
  await field(page, 'Company name').fill(name)
  await save(page)
  await expect(page.getByText('Saved.')).toBeVisible()
  await expect(page.getByText(`Last changed by ${TEST_EMAIL} on`)).toBeVisible()

  // The other person opened the page before the save, so saving warns first.
  await field(otherPage, 'Phone').fill('(617) 555-0199')
  await save(otherPage)
  const warning = otherPage.getByRole('alert').filter({ hasText: 'This record has changed since you opened it.' })
  await warning.getByRole('button', { name: 'Load the latest' }).click()
  await expect(field(otherPage, 'Company name')).toHaveValue(name)

  // Everyone sees the same settings after a refresh.
  await openSettings(otherPage)
  await expect(field(otherPage, 'Company name')).toHaveValue(name)
  await expect(otherPage.getByText(`Last changed by ${TEST_EMAIL} on`)).toBeVisible()

  // A rate out of range is refused beside its field.
  await field(page, 'Tax rate').fill('150')
  await save(page)
  await expect(
    page.getByText('Enter a tax rate from 0 to 100, with up to three decimal places, such as 8.875.'),
  ).toBeVisible()
  await expect(field(page, 'Tax rate')).toHaveAttribute('aria-invalid', 'true')
})

test('the Documents panel changes the sample before saving, and saves a design and an accent', async ({ page }) => {
  await page.goto('/settings')
  const panel = page.getByRole('region', { name: 'Documents' })
  const sample = panel.getByRole('article')
  await expect(sample).toBeVisible()
  await panel.getByText('Bold', { exact: true }).click()
  await expect(sample).toHaveClass(/doc-bold/)
  await panel.getByRole('textbox', { name: /Accent color/ }).fill('#0D6E8F')
  await expect(panel.getByTestId('contrast-hint')).toHaveText(
    'Contrast against white: 5.7 to 1. It needs at least 4.5 to 1.',
  )
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect(panel.getByText('Saved.')).toBeVisible()

  await page.reload()
  await expect(panel.getByRole('radio', { name: 'Bold' })).toBeChecked()
  await expect(panel.getByRole('textbox', { name: /Accent color/ })).toHaveValue('#0D6E8F')

  // A color with too little contrast is refused, and the classic design is put back for the other tests.
  await panel.getByRole('textbox', { name: /Accent color/ }).fill('#06D6A0')
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect(panel.getByText(/contrast of at least 4.5 to 1 against white/).first()).toBeVisible()
  await panel.getByText('Classic', { exact: true }).click()
  await panel.getByRole('textbox', { name: /Accent color/ }).fill('#036B50')
  await panel.getByRole('button', { name: 'Save' }).click()
  await expect(panel.getByText('Saved.')).toBeVisible()
})
