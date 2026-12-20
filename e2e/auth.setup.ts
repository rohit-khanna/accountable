import { expect, SIGNED_IN, signInAs, TEST_EMAIL, test } from './helpers'

test('sign in through the real screen, and keep it for the other tests', async ({ page }) => {
  await page.goto('/')
  await signInAs(page, TEST_EMAIL)
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await page.context().storageState({ path: SIGNED_IN })
})
