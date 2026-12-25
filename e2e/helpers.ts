import path from 'node:path'
import {
  type APIRequestContext,
  type BrowserContext,
  test as base,
  expect,
  type Locator,
  type Page,
  type PlaywrightWorkerArgs,
} from '@playwright/test'
import type { Contact, Deal, Entry, Organization } from '../frontend/src/crm/types'

export { expect }

/** Where the signed-in state is kept between tests. Ignored by git. */
export const SIGNED_IN = path.join(__dirname, '.auth', 'signed-in.json')
export const TEST_EMAIL = 'jane.doe@example.com'
export const OTHER_EMAIL = 'omar@example.com'
/** The stand-in for Supabase Auth signs in any example.com email with this password. */
const TEST_PASSWORD = 'test-password'
const THIS_COMPUTER = ['127.0.0.1', 'localhost']

/** Blocks any request to another computer, and returns the addresses asked for. */
async function keepLocal(context: BrowserContext): Promise<string[]> {
  const outside: string[] = []
  await context.route(
    (url) => !THIS_COMPUTER.includes(url.hostname),
    (route) => {
      outside.push(route.request().url())
      return route.abort()
    },
  )
  return outside
}

/** Calls the backend signed in as a person, without a page. */
export async function requestAs(playwright: PlaywrightWorkerArgs['playwright'], email: string, baseURL?: string) {
  // Read here, not when this file loads: the config imports it before it chooses the ports.
  const authUrl = `http://127.0.0.1:${process.env.E2E_AUTH_PORT}/auth/v1`
  const response = await fetch(`${authUrl}/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: TEST_PASSWORD }),
  })
  const { access_token } = await response.json()
  return playwright.request.newContext({ baseURL, extraHTTPHeaders: { Authorization: `Bearer ${access_token}` } })
}

/** The test every spec uses: its API calls are signed in, and it fails if a page asks for anything outside this computer. */
export const test = base.extend<{ otherPage: Page }>({
  context: async ({ context }, use) => {
    const outside = await keepLocal(context)
    await use(context)
    expect(outside, 'requests outside this computer').toEqual([])
  },
  request: async ({ playwright, baseURL }, use) => {
    const request = await requestAs(playwright, TEST_EMAIL, baseURL)
    await use(request)
    await request.dispose()
  },
  /** A second person's browser, signed in and on the dashboard. */
  otherPage: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({ baseURL, storageState: undefined })
    const outside = await keepLocal(context)
    const page = await context.newPage()
    await page.goto('/')
    await signInAs(page, OTHER_EMAIL)
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
    await use(page)
    await context.close()
    expect(outside, 'requests outside this computer').toEqual([])
  },
})

/** Fill in the sign-in screen and press the button. */
export async function signInAs(page: Page, email: string, password = TEST_PASSWORD) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

export async function openUserMenu(page: Page) {
  await page.getByRole('button', { name: /^Menu for / }).click()
  await expect(page.getByRole('menu')).toBeVisible()
}

export async function signOut(page: Page) {
  await openUserMenu(page)
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
}

let counter = 0

/** A name no other test uses, so tests can share one database. */
export function unique(base: string): string {
  counter += 1
  return `${base} ${Date.now().toString(36)}${counter}`
}

export const money = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n)

/** Today in a zone, as "2026-12-10". */
export function todayIn(zone: string, offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

export class Api {
  constructor(private request: APIRequestContext) {}

  async call<T>(method: 'get' | 'post' | 'put' | 'delete', path: string, data?: unknown): Promise<T> {
    const response = await this.request[method](`/api${path}`, data === undefined ? undefined : { data })
    expect(response.ok(), `${method} ${path}: ${await response.text()}`).toBeTruthy()
    return response.json()
  }

  get = <T>(path: string) => this.call<T>('get', path)

  org(name = unique('Org'), fields: Record<string, unknown> = {}) {
    return this.call<Organization>('post', '/organizations', { name, ...fields })
  }

  contact(name = unique('Person'), fields: Record<string, unknown> = {}) {
    return this.call<Contact>('post', '/contacts', { name, ...fields })
  }

  deal(organization_id: number, fields: Record<string, unknown> = {}) {
    return this.call<Deal>('post', '/deals', {
      name: unique('Deal'),
      organization_id,
      stage: 'new',
      value: 10000,
      ...fields,
    })
  }

  activity(fields: Record<string, unknown>) {
    return this.call<Entry>('post', '/activities', {
      kind: 'call',
      description: unique('Called'),
      happened_at: new Date().toISOString(),
      ...fields,
    })
  }

  move(id: number, stage: string) {
    return this.call<Deal>('post', `/deals/${id}/move`, { stage, index: null })
  }
}

/** Drag with real mouse moves, as dnd-kit needs. */
export async function drag(page: Page, from: Locator, to: Locator, toOffsetY = 12) {
  // A dialog that just closed may still block the pointer for a moment.
  await expect(page.locator('body')).not.toHaveCSS('pointer-events', 'none')
  const a = await boxOf(from)
  const b = await boxOf(to)
  await page.mouse.move(a.x + a.width / 2, a.y + 20)
  await page.mouse.down()
  await page.mouse.move(a.x + a.width / 2 + 10, a.y + 30, { steps: 4 })
  await page.mouse.move(b.x + b.width / 2, b.y + toOffsetY, { steps: 15 })
  await page.mouse.move(b.x + b.width / 2, b.y + toOffsetY + 2, { steps: 3 })
  await page.mouse.up()
  // dnd-kit ignores a new drag until the drop animation has finished.
  await expect(page.locator('.overlay-card')).toHaveCount(0)
  // dnd-kit ignores clicks for 50 ms after a drop; a person is never that quick.
  await page.waitForTimeout(100)
}

export const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
export const card = (page: Page, name: string) => page.locator('article.card', { hasText: name })

/** Card names in a column, top to bottom. */
export async function cardsIn(page: Page, stage: string): Promise<string[]> {
  await expect(page.locator('article.card').first()).toBeVisible()
  return column(page, stage)
    .locator('article.card')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
}

/** Press Tab until the locator has focus. */
export async function tabTo(page: Page, target: Locator, max = 80) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return
    await page.keyboard.press('Tab')
  }
  throw new Error('Could not reach the control with Tab')
}

/** Fails the test if the page logs an error. */
export function watchConsole(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

/** The element's position and size; fails the test if it is not visible. */
export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error(`No bounding box for ${locator}`)
  return box
}

/** The element's text; fails the test if it has none. */
export async function textOf(locator: Locator) {
  const text = await locator.textContent()
  if (text === null) throw new Error(`No text for ${locator}`)
  return text
}

/** Waits for the panels that load last, so the rows have their final height. */
export async function openDashboard(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('list', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)
  await expect(page.getByTestId('lost-total')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Payments received' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Bills to pay' })).toBeVisible()
}

/** The space above a panel's content and the space below it, inside its padding. */
export function spaceAround(panel: Element) {
  const box = panel.getBoundingClientRect()
  const style = getComputedStyle(panel)
  const content = [...panel.querySelectorAll('*')].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0)
  const top = Math.min(...content.map((r) => r.top))
  const end = Math.max(...content.map((r) => r.bottom))
  return {
    above: top - box.top - Number.parseFloat(style.paddingTop),
    below: box.bottom - Number.parseFloat(style.paddingBottom) - end,
  }
}
