import { Api, expect, signInAs, signOut, TEST_EMAIL, tabTo, test } from './helpers'

const LABEL = `Menu for ${TEST_EMAIL}`

test('the menu is on every page, with the right initials', async ({ page, request }) => {
  const org = await new Api(request).org()
  for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', `/organizations/${org.id}`]) {
    await page.goto(path)
    await expect(page.getByRole('button', { name: LABEL }), path).toHaveText('JD')
  }
})

test('works with the keyboard alone', async ({ page }) => {
  await page.goto('/organizations')
  const button = page.getByRole('button', { name: LABEL })
  await tabTo(page, button)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(button).toBeFocused()

  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

  await expect(button).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused()
  await page.keyboard.press('End')
  await expect(page.getByRole('menuitem', { name: 'Sign out' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})

test('signing out returns to the sign-in screen, and signing in again opens the same page', async ({ page }) => {
  await page.goto('/deals')
  await signOut(page)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await signInAs(page, TEST_EMAIL)
  await expect(page.getByRole('heading', { name: 'Deals', level: 1 })).toBeVisible()
  // The menu must not leave the page blocked.
  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
