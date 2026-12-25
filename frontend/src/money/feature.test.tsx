import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import {
  fakeApi,
  makeContact,
  makeDashboard,
  makeDeal,
  makeDealDetail,
  makeEntry,
  makeOrganization,
  renderApp,
} from '../test-utils'

// A test feature that fills in only its own feature file, as quotes, invoices and bills will.
vi.mock('./quotes/feature', async () => {
  // vi.mock runs before the file's imports, so JSX can't be used here: React is loaded inside instead.
  const { createElement: h } = await import('react')
  const { MoneyIcon } = await import('./components/Icons')
  return {
    QUOTES: {
      links: [{ to: '/test-money', label: 'Test page', Icon: MoneyIcon }],
      routes: [{ path: 'test-money', element: h('p', null, 'The test page') }],
      searchGroups: [{ kind: 'test_records', label: 'Test records', content: () => null }],
      dealPanels: [({ deal }: { deal: { name: string } }) => h('section', null, `Test panel for ${deal.name}`)],
      organizationPanels: [
        ({ organization }: { organization: { name: string } }) =>
          h('section', null, `Test panel for ${organization.name}`),
      ],
      dashboardPanels: [() => h('section', null, 'Test money panel')],
    },
  }
})

afterEach(() => vi.unstubAllGlobals())

test('a feature page shows the Money menu, which opens it and is marked while it is open', async () => {
  fakeApi({})
  const { user } = renderApp('/nowhere')
  const menu = screen.getByRole('button', { name: 'Money' })
  expect(menu).not.toHaveClass('on')
  await user.click(menu)
  await user.click(await screen.findByRole('menuitem', { name: 'Test page' }))
  expect(await screen.findByText('The test page')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Money' })).toHaveClass('on')
})

test("a feature's search group joins the search box", () => {
  fakeApi({})
  renderApp('/nowhere')
  expect(
    screen.getByRole('combobox', {
      name: 'Search organizations, contacts, deals, products, test records and invoices',
    }),
  ).toBeInTheDocument()
})

test("a feature's panel shows on the deal page", async () => {
  fakeApi({ 'GET /deals/10': makeDealDetail({ timeline: [makeEntry()] }) })
  renderApp('/deals/10')
  expect(await screen.findByText('Test panel for Acme renewal')).toBeInTheDocument()
})

test("a feature's panel shows on the organization page", async () => {
  fakeApi({
    'GET /organizations/1': { ...makeOrganization(), contacts: [makeContact()], deals: [makeDeal()], timeline: [] },
  })
  renderApp('/organizations/1')
  expect(await screen.findByText('Test panel for Acme')).toBeInTheDocument()
})

test("a feature's dashboard panel shows in the Money section", async () => {
  fakeApi({ 'GET /dashboard': makeDashboard() })
  renderApp('/')
  const section = await screen.findByRole('region', { name: 'Money' })
  expect(within(section).getByText('Test money panel')).toBeInTheDocument()
})
