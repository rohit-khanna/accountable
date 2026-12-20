import { Api, expect, signInAs, TEST_EMAIL, test } from './helpers'

const signedOut = { storageState: { cookies: [], origins: [] } }
const WRONG = "That email and password don't match. Check them and try again."

test.describe('signed out', () => {
  test.use(signedOut)

  test('every page shows the sign-in screen and the API refuses', async ({ page, request, playwright, baseURL }) => {
    const org = await new Api(request).org()
    for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', `/organizations/${org.id}`, '/x']) {
      await page.goto(path)
      await expect(page.getByRole('button', { name: 'Sign in' }), path).toBeVisible()
      await expect(page.getByRole('navigation')).toHaveCount(0)
    }
    const nobody = await playwright.request.newContext({ baseURL })
    for (const path of ['/api/dashboard', '/api/deals', `/api/organizations/${org.id}`]) {
      expect((await nobody.get(path)).status(), path).toBe(401)
    }
    await nobody.dispose()
  })

  test('a wrong password shows the message; the right one opens the address asked for and lasts after a reload', async ({
    page,
    request,
  }) => {
    const org = await new Api(request).org()
    const heading = page.getByRole('heading', { name: org.name, level: 1 })
    await page.goto(`/organizations/${org.id}`)
    await signInAs(page, TEST_EMAIL, 'not the password')
    await expect(page.getByRole('alert')).toHaveText(WRONG)
    await signInAs(page, TEST_EMAIL)
    await expect(heading).toBeVisible()
    await page.reload()
    await expect(heading).toBeVisible()
  })

  test('signing in works with the keyboard alone', async ({ page }) => {
    await page.goto('/')
    await page.keyboard.press('Tab')
    await page.keyboard.type(TEST_EMAIL)
    await page.keyboard.press('Tab')
    await page.keyboard.type('test-password')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  })
})

test('a token that stops working brings the sign-in screen back', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
  await page.evaluate(() => {
    const key = 'accountable-session'
    const session = JSON.parse(localStorage.getItem(key) ?? '{}')
    localStorage.setItem(key, JSON.stringify({ ...session, access_token: 'no-longer-valid' }))
  })
  await page.getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
})
