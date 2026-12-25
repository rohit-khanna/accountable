import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { Contact, Deal, Organization } from '../types'
import DealForm from './DealForm'

const org = (id: number, name: string): Organization => ({
  id,
  name,
  website: null,
  industry: null,
  notes: null,
  time_zone: 'America/New_York',
  type: 'customer',
  contact_count: 0,
  open_deal_count: 0,
  created_at: '',
  added_by: 'jane.doe@acme.com',
  version: 1,
})
const person = (id: number, name: string, o: Organization | null): Contact => ({
  id,
  name,
  email: null,
  phone: null,
  job_title: null,
  organization_id: o?.id ?? null,
  organization_name: o?.name ?? null,
  status: 'lead',
  time_zone: 'America/New_York',
  created_at: '',
  added_by: 'jane.doe@acme.com',
  version: 1,
})
const acme = org(1, 'Acme Corp')
const globex = org(2, 'Globex')
const contacts = [person(10, 'Zed Adams', globex), person(11, 'Jane Doe', globex), person(12, 'Tom Brooks', acme)]

const deal = (stage: Deal['stage']): Deal => ({
  id: 5,
  name: 'Acme renewal',
  organization_id: 1,
  organization_name: 'Acme Corp',
  time_zone: 'America/New_York',
  stage,
  value: 1000,
  probability: 100,
  expected_revenue: 1000,
  planned_close_date: null,
  actual_close_date: stage === 'won' || stage === 'lost' ? '2026-12-01' : null,
  main_contact_id: null,
  main_contact_name: null,
  main_contact_job_title: null,
  main_contact_organization_id: null,
  reopened_from_id: null,
  reopened_from_name: null,
  position: 0,
  furthest_stage: 'won',
  late: false,
  days_in_stage: null,
  days_to_close: 4,
  last_activity: null,
  next_follow_up: null,
  stage_changed_at: null,
  created_at: '',
  added_by: 'jane.doe@acme.com',
  version: 1,
})

function setup(props: Partial<Parameters<typeof DealForm>[0]> = {}) {
  render(<DealForm organizations={[acme, globex]} contacts={contacts} save={vi.fn()} onCancel={vi.fn()} {...props} />)
  return userEvent.setup()
}

test('picking a stage fills in its probability', async () => {
  const user = setup()
  expect(screen.getByLabelText(/probability/i)).toHaveValue('5')
  await user.selectOptions(screen.getByLabelText(/stage/i), 'negotiation')
  expect(screen.getByLabelText(/probability/i)).toHaveValue('70')
  await user.clear(screen.getByLabelText(/probability/i))
  await user.type(screen.getByLabelText(/probability/i), '65')
  expect(screen.getByLabelText(/probability/i)).toHaveValue('65')
})

test("the organization's contacts are listed first", async () => {
  const user = setup()
  await user.selectOptions(screen.getByLabelText(/organization/i), '1')
  const names = within(screen.getByLabelText(/main contact/i))
    .getAllByRole('option')
    .map((o) => o.textContent)
  expect(names).toEqual(['No main contact', 'Tom Brooks', 'Zed Adams, Globex', 'Jane Doe, Globex'])
})

test('a contact from another organization shows the warning', async () => {
  const user = setup()
  await user.selectOptions(screen.getByLabelText(/organization/i), '1')
  await user.selectOptions(screen.getByLabelText(/main contact/i), '11')
  expect(screen.getByText('Jane Doe works at Globex, not Acme Corp.')).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText(/main contact/i), '12')
  expect(screen.queryByText(/works at/)).toBeNull()
})

test('actual close date is hidden for open deals', () => {
  setup({ deal: deal('proposal') })
  expect(screen.queryByLabelText(/actual close date/i)).toBeNull()
})

test('actual close date shows for a closed deal', () => {
  setup({ deal: deal('won') })
  expect(screen.getByLabelText(/actual close date/i)).toHaveValue('2026-12-01')
})

test('a closed deal offers its own stage and the open stages only', () => {
  setup({ deal: deal('won') })
  const stages = within(screen.getByLabelText(/stage/i))
    .getAllByRole('option')
    .map((o) => o.textContent)
  expect(stages).toEqual(['Won', 'New', 'Qualified', 'Proposal', 'Negotiation'])
})

test('moving a closed deal to an open stage asks first, then reopens with the form values', async () => {
  const reopen = vi.fn().mockResolvedValue({})
  const save = vi.fn()
  const user = setup({ deal: deal('won'), reopen, save })
  await user.selectOptions(screen.getByLabelText(/stage/i), 'proposal')
  await user.clear(screen.getByLabelText(/value/i))
  await user.type(screen.getByLabelText(/value/i), '2500')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(
    await screen.findByText(
      'Acme renewal is Won. Reopening it creates a new deal at Proposal and leaves this one as it is.',
    ),
  ).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Reopen as a new deal' }))
  expect(reopen).toHaveBeenCalledWith('proposal', expect.objectContaining({ value: 2500, stage: 'proposal' }))
  expect(save).not.toHaveBeenCalled()
})

test('value must be a whole number', async () => {
  const user = setup()
  await user.type(screen.getByLabelText(/name/i), 'D')
  await user.selectOptions(screen.getByLabelText(/organization/i), '1')
  await user.type(screen.getByLabelText(/value/i), '12.5')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(screen.getByText('Enter a whole number of dollars, zero or more.')).toBeInTheDocument()
})

test('only customers and organizations of both types are offered', () => {
  const supplier = { ...org(3, 'Cloudnine Software'), type: 'supplier' as const }
  const both = { ...org(4, 'Stark Supplies'), type: 'both' as const }
  setup({ organizations: [acme, globex, supplier, both] })
  const names = within(screen.getByLabelText(/organization/i))
    .getAllByRole('option')
    .map((o) => o.textContent)
  expect(names).toEqual(['Pick an organization', 'Acme Corp', 'Globex', 'Stark Supplies'])
})
