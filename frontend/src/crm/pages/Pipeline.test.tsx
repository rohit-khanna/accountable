import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeDeal, refuse, renderApp, setWidth } from '../../test-utils'

afterEach(() => vi.unstubAllGlobals())

const proposal = makeDeal({
  late: true,
  last_activity: { kind: 'email', happened_at: '2026-12-08T15:00:00Z' },
  next_follow_up: { date: '2026-12-01', description: 'Send the quote', overdue: true },
})
const fresh = makeDeal({
  id: 11,
  name: 'Pilot',
  stage: 'new',
  value: 4000,
  probability: 10,
  expected_revenue: 400,
  planned_close_date: null,
  main_contact_id: null,
  main_contact_name: null,
  main_contact_job_title: null,
  days_in_stage: null,
  reopened_from_id: 3,
  reopened_from_name: 'Old pilot',
})
const won = makeDeal({
  id: 12,
  name: 'Big win',
  stage: 'won',
  value: 30000,
  probability: 100,
  expected_revenue: 30000,
  actual_close_date: '2026-12-02',
  days_to_close: 40,
})

const column = (name: string) => screen.getByRole('region', { name })

async function moveWithMenu(user: UserEvent, deal: string, to: string) {
  const trigger = await screen.findByRole('button', { name: `Move ${deal} to another stage` })
  trigger.focus()
  await user.keyboard('{Enter}')
  await user.click(await screen.findByRole('menuitem', { name: to }))
}

test('shows each stage with its cards and totals', async () => {
  fakeApi({ 'GET /deals': [proposal, fresh, won] })
  renderApp('/pipeline')
  expect(screen.getByText('Loading the pipeline...')).toBeInTheDocument()
  expect(await screen.findByTestId('board-value')).toHaveTextContent('$16,000')
  expect(screen.getByTestId('board-expected')).toHaveTextContent('$6,400')
  expect(screen.getByTestId('board-count')).toHaveTextContent('2')
  expect(screen.getByText(/1 open deal is late\./)).toBeInTheDocument()
  expect(column('Proposal')).toHaveTextContent(/1 deal(?!s)/)
  expect(column('Proposal')).toHaveTextContent('1 late')
  expect(screen.getByTestId('total-won')).toHaveTextContent('$30,000')
  const pilot = within(column('New')).getByRole('article', { name: 'Pilot' })
  expect(pilot).toHaveTextContent('No close date')
  expect(pilot).toHaveTextContent('No main contact')
  expect(within(pilot).getByRole('link', { name: 'Old pilot' })).toHaveAttribute('href', '/deals/3')
  expect(within(column('Won')).getByRole('article', { name: 'Big win' })).toHaveTextContent('Closed')
})

test('hovering a card shows its details panel', async () => {
  fakeApi({ 'GET /deals': [proposal, fresh, won] })
  renderApp('/pipeline')
  const card = await screen.findByRole('article', { name: 'Acme renewal' })
  fireEvent.mouseEnter(card)
  const panel = screen.getByRole('tooltip', { name: 'Details for Acme renewal' })
  expect(panel).toHaveTextContent('$12,000 at 50%')
  expect(panel).toHaveTextContent('Email,')
  expect(panel).toHaveTextContent('Send the quote')
  expect(panel).toHaveAttribute('data-side', 'right')
  fireEvent.mouseLeave(card)
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

  fireEvent.focus(screen.getByRole('article', { name: 'Pilot' }))
  const pilotPanel = screen.getByRole('tooltip', { name: 'Details for Pilot' })
  expect(pilotPanel).toHaveTextContent('None yet')
  expect(pilotPanel).toHaveTextContent('None set')
  fireEvent.blur(screen.getByRole('article', { name: 'Pilot' }))

  fireEvent.mouseEnter(screen.getByRole('article', { name: 'Big win' }))
  const wonPanel = screen.getByRole('tooltip', { name: 'Details for Big win' })
  expect(wonPanel).toHaveTextContent('40 days')
  expect(wonPanel).toHaveAttribute('data-side', 'left')
})

test('moving a card with its menu saves the move', async () => {
  const api = fakeApi({ 'GET /deals': [proposal, fresh, won], 'POST /deals/10/move': proposal })
  const { user } = renderApp('/pipeline')
  await moveWithMenu(user, 'Acme renewal', 'Negotiation')
  await waitFor(() => expect(api.sent('POST', '/deals/10/move')).toHaveLength(1))
  expect(api.sent('POST', '/deals/10/move')[0].body).toEqual({ stage: 'negotiation', index: null })
})

test('a refused move shows why', async () => {
  fakeApi({ 'GET /deals': [proposal, fresh, won], 'POST /deals/10/move': refuse('Pick an open stage.') })
  const { user } = renderApp('/pipeline')
  await moveWithMenu(user, 'Acme renewal', 'Won')
  expect(await screen.findByText('Pick an open stage.')).toHaveClass('toast')
})

test('reopening a Won deal asks first', async () => {
  const api = fakeApi({ 'GET /deals': [proposal, fresh, won], 'POST /deals/12/reopen': fresh })
  const { user } = renderApp('/pipeline')
  await moveWithMenu(user, 'Big win', 'New')
  let confirm = screen.getByRole('alertdialog', { name: 'Reopen Big win?' })
  expect(confirm).toHaveTextContent('Big win is Won. Reopening it creates a new deal at New')
  await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(api.sent('POST', '/deals/12/reopen')).toHaveLength(0)

  await moveWithMenu(user, 'Big win', 'Qualified')
  confirm = screen.getByRole('alertdialog', { name: 'Reopen Big win?' })
  await user.click(within(confirm).getByRole('button', { name: 'Reopen as a new deal' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  expect(api.sent('POST', '/deals/12/reopen')[0].body).toEqual({ stage: 'qualified', values: null })
})

test('adding a deal from a column starts at that stage', async () => {
  fakeApi({ 'GET /deals': [proposal] })
  const { user } = renderApp('/pipeline')
  await user.click(await screen.findByRole('button', { name: 'Add deal in Negotiation' }))
  const dialog = screen.getByRole('dialog', { name: 'Add deal' })
  expect(within(dialog).getByLabelText(/stage/i)).toHaveValue('negotiation')
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('on small screens, one stage shows at a time, and the address picks it', async () => {
  setWidth(375)
  fakeApi({ 'GET /deals': [proposal, fresh, won] })
  const { user } = renderApp('/pipeline?stage=proposal')
  expect(await screen.findByRole('button', { name: 'Proposal 1 deal' })).toHaveAttribute('aria-pressed', 'true')
  const stages = within(screen.getByRole('group', { name: 'Stage' })).getAllByRole('button')
  const names = [
    'New 1 deal',
    'Qualified 0 deals',
    'Proposal 1 deal',
    'Negotiation 0 deals',
    'Won 1 deal',
    'Lost 0 deals',
  ]
  expect(stages).toHaveLength(names.length)
  for (const [i, name] of names.entries()) expect(stages[i]).toHaveAccessibleName(name)
  expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual(['Acme renewal'])
  expect(screen.getByTestId('total-proposal')).toHaveTextContent('$12,000')

  await user.click(screen.getByRole('button', { name: 'New 1 deal' }))
  expect(screen.getAllByRole('article').map((a) => a.getAttribute('aria-label'))).toEqual(['Pilot'])
  await user.click(screen.getByRole('button', { name: 'Lost 0 deals' }))
  expect(screen.getByText('No deals in Lost.')).toBeInTheDocument()
})

test('on small screens, Details holds the same facts as the desktop panel', async () => {
  fakeApi({ 'GET /deals': [proposal] })
  renderApp('/pipeline')
  fireEvent.mouseEnter(await screen.findByRole('article', { name: 'Acme renewal' }))
  const facts = screen.getByRole('tooltip').querySelector('dl')?.textContent
  cleanup()

  setWidth(375)
  renderApp('/pipeline?stage=proposal')
  const details = (await screen.findByText('Details')).closest('details')
  expect(facts).toContain('Send the quote')
  expect(details?.querySelector('dl')?.textContent).toBe(facts)
})

test('on small screens, a message says where a moved deal went', async () => {
  setWidth(375)
  const api = fakeApi({ 'GET /deals': [proposal], 'POST /deals/10/move': proposal })
  const { user } = renderApp('/pipeline?stage=proposal')
  const trigger = await screen.findByRole('button', { name: 'Move to another stage: Acme renewal' })
  trigger.focus()
  await user.keyboard('{Enter}')
  await user.click(await screen.findByRole('menuitem', { name: 'Won' }))
  expect(await screen.findByText('Acme renewal moved to Won.')).toHaveClass('toast')
  expect(api.sent('POST', '/deals/10/move')[0].body).toEqual({ stage: 'won', index: null })
})
