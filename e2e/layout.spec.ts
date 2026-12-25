import { expect, openDashboard, spaceAround, test } from './helpers'

// Runs before every other test, in its own project (see playwright.config.ts), because how tall these panels are
// depends on the data: other tests add bills and invoices.

for (const colorScheme of ['light', 'dark'] as const) {
  test(`at 1440 px, in ${colorScheme} mode, the money panels have little blank space`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.setViewportSize({ width: 1440, height: 900 })
    await openDashboard(page)
    await expect(page.getByRole('img', { name: /Bills due in the next 30 days/ })).toBeVisible()
    for (const heading of ['What customers owe', 'Payments received', 'Bills to pay', 'Due in the next 30 days']) {
      const panel = page
        .locator('section.panel')
        .filter({ has: page.getByRole('heading', { name: heading, exact: true }) })
      // The timeline is drawn again once it has measured its width, so measure until the layout settles.
      await expect
        .poll(async () => (await panel.evaluate(spaceAround)).below, { message: heading })
        .toBeLessThanOrEqual(40)
    }
  })
}
