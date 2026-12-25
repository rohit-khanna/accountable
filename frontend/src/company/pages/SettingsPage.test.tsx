import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { PanelsProvider } from '../../components/Panels'
import { fakeApi, hasChanged, makeCompanySettings, Reply, renderApp } from '../../test-utils'
import { TAX_RATE_MESSAGE } from '../lib/rules'
import SettingsPage from './SettingsPage'

afterEach(() => vi.unstubAllGlobals())

const PATH = '/company-settings'
const field = (label: string) => screen.getByLabelText(label, { exact: false })

async function open(routes = {}) {
  const api = fakeApi({ [`GET ${PATH}`]: makeCompanySettings(), ...routes })
  const { user } = renderApp('/settings')
  expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeInTheDocument()
  return { api, user, save: () => user.click(screen.getByRole('button', { name: 'Save' })) }
}

test('fills the form from the settings and says who last changed them and when', async () => {
  await open()
  expect(field('Company name')).toHaveValue('Lumen Works Software Inc.')
  expect(field('Address')).toHaveValue('200 Summer Street\nBoston, MA 02210')
  expect(field('Tax rate (%)')).toHaveValue('6.25')
  expect(field('Payment terms (days)')).toHaveValue('30')
  expect(field('Invoice number prefix')).toHaveValue('INV-')
  expect(screen.getByText('Last changed by nina@acme.com on Dec 10, 2026, 3:15 PM EST')).toBeInTheDocument()
})

test('a save sends every field and shows Saved. until a field is changed again', async () => {
  let current = makeCompanySettings()
  const { api, user, save } = await open({
    [`GET ${PATH}`]: () => current,
    [`PUT ${PATH}`]: (body: Record<string, unknown>) => {
      current = makeCompanySettings({ ...body, version: 3, changed_by: 'jane.doe@acme.com' })
      return current
    },
  })
  const rate = field('Tax rate (%)')
  await user.clear(rate)
  await user.type(rate, '8.875')
  await user.clear(field('Phone'))
  await save()
  expect(await screen.findByText('Saved.')).toBeInTheDocument()
  expect(api.sent('PUT', PATH)[0].body).toEqual({
    name: 'Lumen Works Software Inc.',
    address: '200 Summer Street\nBoston, MA 02210',
    email: 'billing@lumenworks.example.com',
    phone: null,
    tax_label: 'Sales tax',
    tax_rate_thousandths: 8875,
    payment_terms_days: 30,
    quote_prefix: 'QT-',
    invoice_prefix: 'INV-',
    version: 2,
  })
  expect(screen.getByText(/Last changed by jane.doe@acme.com/)).toBeInTheDocument()
  await user.type(field('Phone'), '1')
  expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  // The next save sends the new version, so it doesn't warn about this person's own change.
  await save()
  expect(api.sent('PUT', PATH)[1].body).toMatchObject({ version: 3, phone: '1' })
})

test('a rate out of range shows its message beside the field and is not sent', async () => {
  const { api, user, save } = await open()
  const rate = field('Tax rate (%)')
  await user.clear(rate)
  await user.type(rate, '150')
  await save()
  expect(await screen.findByText(TAX_RATE_MESSAGE)).toBeInTheDocument()
  expect(rate).toHaveAttribute('aria-invalid', 'true')
  expect(api.sent('PUT', PATH)).toHaveLength(0)
})

test("the backend's messages show beside their fields", async () => {
  const errors = { quote_prefix: 'Enter up to 10 letters, digits or hyphens, such as QT-.' }
  const { save } = await open({
    [`PUT ${PATH}`]: new Reply(422, { detail: errors.quote_prefix, field: 'quote_prefix', errors }),
  })
  await save()
  expect(await screen.findByText(errors.quote_prefix)).toBeInTheDocument()
  expect(field('Quote number prefix')).toHaveAttribute('aria-invalid', 'true')
})

test("warns before saving over someone else's change, and can load the latest or save anyway", async () => {
  const latest = makeCompanySettings({ name: 'Changed by Omar', version: 3, changed_by: 'omar@acme.com' })
  const { api, user, save } = await open({
    [`PUT ${PATH}`]: (body: { version: number | null }) => (body.version === null ? latest : hasChanged(latest)),
  })
  await save()
  const warning = await screen.findByRole('alert')
  expect(warning).toHaveTextContent('This record has changed since you opened it.')
  await user.click(within(warning).getByRole('button', { name: 'Load the latest' }))
  expect(field('Company name')).toHaveValue('Changed by Omar')
  expect(screen.queryByText('Saved.')).not.toBeInTheDocument()
  await save()
  await user.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Save anyway' }))
  expect(api.sent('PUT', PATH).at(-1)?.body).toMatchObject({ version: null })
})

const Extra = () => <section aria-label="Extra settings">Extra</section>

test('draws the panels other areas add, under Company details', async () => {
  fakeApi({ [`GET ${PATH}`]: makeCompanySettings() })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PanelsProvider panels={{ settingsPanels: [Extra] }}>
        <SettingsPage />
      </PanelsProvider>
    </QueryClientProvider>,
  )
  const extra = await screen.findByRole('region', { name: 'Extra settings' })
  const details = screen.getByRole('heading', { name: 'Company details' })
  expect(details.compareDocumentPosition(extra) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
