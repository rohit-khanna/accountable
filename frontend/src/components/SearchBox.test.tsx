import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { fakeApi, makeContact, makeDealDetail, refuse, renderApp, setWidth } from '../test-utils'
import type { SearchResultGroup, SearchResults } from '../types'

afterEach(() => vi.unstubAllGlobals())

const NONE: SearchResultGroup = { total: 0, results: [] }
const nothing: SearchResults = { organizations: NONE, contacts: NONE, deals: NONE }
const acme: SearchResults = {
  organizations: {
    total: 12,
    results: [1, 2, 3, 4, 5].map((id) => ({ id, name: `Acme ${id}`, organization_name: null, stage: null })),
  },
  contacts: NONE,
  deals: { total: 1, results: [{ id: 10, name: 'Acme renewal', organization_name: 'Acme 1', stage: 'won' }] },
}
const dealPage = { 'GET /deals/10': makeDealDetail(), 'GET /contacts/5': { ...makeContact(), deals: [], timeline: [] } }

async function searchFor(text: string, routes: Record<string, unknown>) {
  const backend = fakeApi({ ...dealPage, ...routes })
  const { user } = renderApp('/nowhere')
  const box = screen.getByRole('combobox', {
    name: 'Search organizations, contacts, deals, products, quotes and invoices',
  })
  await user.type(box, text)
  return { user, box, backend }
}

test('shows the groups with results, and how to see more', async () => {
  const { box, backend } = await searchFor(' acme ', { 'GET /search?q=acme': acme })
  const organizations = await screen.findByRole('group', { name: 'Organizations' })
  expect(within(organizations).getAllByRole('option')).toHaveLength(5)
  expect(organizations).toHaveTextContent('Showing 5 of 12. Type more to narrow it down.')
  const deals = screen.getByRole('group', { name: 'Deals' })
  expect(within(deals).getByRole('option')).toHaveTextContent('Acme renewal Acme 1 Won')
  expect(deals).not.toHaveTextContent('Showing')
  expect(screen.queryByRole('group', { name: 'Contacts' })).not.toBeInTheDocument()
  expect(screen.getByTestId('search-count')).toHaveTextContent('13 results')
  expect(box).toHaveAttribute('aria-expanded', 'true')
  // Typing quickly asks the backend once.
  expect(backend.calls.filter((c) => c.path.startsWith('/search'))).toHaveLength(1)
})

test('says when nothing matches, and when the search fails', async () => {
  const { user, box } = await searchFor('zzz', {
    'GET /search?q=zzz': nothing,
    'GET /search?q=zzzz': refuse('The server is busy.'),
  })
  await waitFor(() => expect(screen.getByTestId('search-count')).toHaveTextContent('Nothing matches "zzz".'))
  await user.type(box, 'z')
  await waitFor(() => expect(screen.getByTestId('search-count')).toHaveTextContent('Could not search. Try again.'))
})

test('choosing a result opens its page, closes the panel and clears the box', async () => {
  const { user, box } = await searchFor('acme', { 'GET /search?q=acme': acme })
  await user.click(await screen.findByRole('option', { name: /Acme renewal/ }))
  expect(await screen.findByRole('heading', { name: /Acme renewal/, level: 1 })).toBeInTheDocument()
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(box).toHaveValue('')
})

test('the arrow keys move the highlight round, and Enter opens the highlighted one', async () => {
  const { user, box } = await searchFor('acme', { 'GET /search?q=acme': acme })
  const options = await screen.findAllByRole('option')
  const highlighted = () => options.findIndex((o) => o.getAttribute('aria-selected') === 'true')
  await user.keyboard('{Enter}')
  expect(screen.getByText('Page not found')).toBeInTheDocument()

  await user.keyboard('{ArrowDown}')
  expect(highlighted()).toBe(0)
  expect(box).toHaveAttribute('aria-activedescendant', options[0].id)
  await user.keyboard('{ArrowDown}')
  expect(highlighted()).toBe(1)
  await user.keyboard('{ArrowUp}{ArrowUp}')
  expect(highlighted()).toBe(5)
  await user.keyboard('{ArrowDown}{ArrowUp}')
  expect(highlighted()).toBe(5)
  expect(box).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(await screen.findByRole('heading', { name: /Acme renewal/, level: 1 })).toBeInTheDocument()
})

test('Escape closes the panel, and so does leaving the box', async () => {
  const { user, box } = await searchFor('acme', { 'GET /search?q=acme': acme })
  await screen.findAllByRole('option')
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  expect(box).toHaveValue('acme')
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('listbox')).toBeInTheDocument()
  await user.tab()
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
})

test('a slow old answer never replaces a newer one', async () => {
  let answerSlowly: (reply: unknown) => void = () => {}
  const slow = new Promise((resolve) => {
    answerSlowly = resolve
  })
  const { user, box } = await searchFor('a', { 'GET /search?q=a': () => slow, 'GET /search?q=ab': acme })
  await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/search?q=a', expect.anything()))
  await user.type(box, 'b')
  expect(await screen.findAllByRole('option')).toHaveLength(6)
  answerSlowly(nothing)
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(screen.getAllByRole('option')).toHaveLength(6)
})

test('shows the shortcut only while the box is empty, and tells screen readers', async () => {
  const { user, box } = await searchFor('a', { 'GET /search?q=a': nothing })
  expect(box).toHaveAttribute('aria-keyshortcuts', 'Control+K')
  expect(screen.queryByText('Ctrl K')).not.toBeInTheDocument()
  await user.clear(box)
  expect(screen.getByText('Ctrl K')).toHaveAttribute('aria-hidden', 'true')
})

test("the shortcut moves to the box, selects its text and stops the browser's own action", async () => {
  const { box } = await searchFor('acme', { 'GET /search?q=acme': acme })
  box.blur()
  // False means that the browser's own action was stopped.
  expect(fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true })).toBe(false)
  expect(box).toHaveFocus()
  expect((box as HTMLInputElement).selectionStart).toBe(0)
  expect((box as HTMLInputElement).selectionEnd).toBe('acme'.length)
  expect(fireEvent.keyDown(document.body, { key: 'f', ctrlKey: true })).toBe(true)
})

test('on a phone, the shortcut opens the box, which shows no hint', () => {
  fakeApi({})
  setWidth(375)
  renderApp('/nowhere')
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  fireEvent.keyDown(document.body, { key: 'k', ctrlKey: true })
  expect(screen.getByRole('combobox')).toHaveFocus()
  expect(screen.queryByText('Ctrl K')).not.toBeInTheDocument()
})

test('a product shows its price, and an archived one its chip', async () => {
  const products = {
    total: 2,
    results: [
      { id: 7, name: 'Online training pack', price_cents: 60_000, archived: true },
      { id: 8, name: 'Training day', price_cents: 185_000, archived: false },
    ],
  }
  await searchFor('training', { 'GET /search?q=training': { ...nothing, products } })
  const group = await screen.findByRole('group', { name: 'Products' })
  const [pack, day] = within(group).getAllByRole('option')
  expect(pack).toHaveTextContent('Online training pack $600.00 Archived')
  expect(day).toHaveTextContent('Training day $1,850.00')
  expect(day).not.toHaveTextContent('Archived')
})
