import { screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeOrganization, renderApp } from '../../../test-utils'
import { makeBill, makeBillList } from '../test-data'

afterEach(() => vi.unstubAllGlobals())

const page = (type: 'customer' | 'supplier' | 'both') => ({
  ...makeOrganization({ id: 7, name: 'Cloudnine Software', type }),
  contacts: [],
  deals: [],
  timeline: [],
})

test("a supplier's page lists its bills, newest bill date first", async () => {
  const older = makeBill({ id: 1, number: 'CN-0999', bill_date: '2026-10-31', status: 'paid' })
  const newer = makeBill({ id: 2, number: 'CN-1001' })
  fakeApi({ 'GET /organizations/7': page('supplier'), 'GET /bills?organization_id=7': makeBillList([older, newer]) })
  renderApp('/organizations/7')
  const list = await screen.findByRole('list', { name: 'Bills' })
  expect(
    within(list)
      .getAllByRole('link')
      .map((a) => a.textContent),
  ).toEqual(['CN-1001', 'CN-0999'])
  expect(list).toHaveTextContent('$862.50')
  expect(screen.getByRole('button', { name: 'Add bill' })).toBeInTheDocument()
})

test('an organization of both types shows its bills too', async () => {
  fakeApi({ 'GET /organizations/7': page('both'), 'GET /bills?organization_id=7': makeBillList([]) })
  renderApp('/organizations/7')
  expect(await screen.findByText('No bills yet.')).toBeInTheDocument()
})

test('a customer has no bills panel', async () => {
  const api = fakeApi({ 'GET /organizations/7': page('customer') })
  renderApp('/organizations/7')
  await screen.findByRole('heading', { name: 'Contacts' })
  expect(screen.queryByRole('heading', { name: 'Bills' })).not.toBeInTheDocument()
  expect(api.calls.some((c) => c.path.startsWith('/bills'))).toBe(false)
})
