import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { setTestSession } from '../test-session'
import { setWidth } from '../test-utils'
import DataTable, { type Column } from './DataTable'

afterEach(() => vi.unstubAllGlobals())

interface Row {
  id: number
  name: string
  city: string
  value: number
}

const rows: Row[] = [
  { id: 1, name: 'Acme Corp', city: 'Boston', value: 300 },
  { id: 2, name: 'globex', city: 'Chicago', value: 1000 },
  { id: 3, name: 'Initech', city: 'Austin', value: 20 },
]
const columns: Column<Row>[] = [
  { id: 'name', header: 'Name', value: (r) => r.name },
  { id: 'city', header: 'City', value: (r) => r.city },
  { id: 'value', header: 'Value', value: (r) => r.value, numeric: true },
]

function setup(data = rows) {
  render(
    <DataTable
      label="Organizations"
      rows={data}
      columns={columns}
      item={(r) => <a href={`/${r.id}`}>{r.name}</a>}
      addLabel="Add organization"
      onAdd={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
      rowName={(r) => r.name}
    />,
  )
  return userEvent.setup()
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[0].textContent)

test('search filters across text columns, ignoring case', async () => {
  const user = setup()
  await user.type(screen.getByRole('searchbox', { name: /search organizations/i }), 'GLOB')
  expect(names()).toEqual(['globex'])
  await user.clear(screen.getByRole('searchbox'))
  await user.type(screen.getByRole('searchbox'), 'austin')
  expect(names()).toEqual(['Initech'])
})

test('clicking a heading sorts ascending then descending, with an arrow', async () => {
  const user = setup()
  const nameHeader = screen.getByRole('columnheader', { name: /name/i })
  await user.click(within(nameHeader).getByRole('button'))
  expect(names()).toEqual(['Acme Corp', 'globex', 'Initech'])
  expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
  expect(nameHeader).toHaveTextContent('↑')
  await user.click(within(nameHeader).getByRole('button'))
  expect(names()).toEqual(['Initech', 'globex', 'Acme Corp'])
  expect(nameHeader).toHaveAttribute('aria-sort', 'descending')
  expect(nameHeader).toHaveTextContent('↓')

  const valueHeader = screen.getByRole('columnheader', { name: /value/i })
  await user.click(within(valueHeader).getByRole('button'))
  expect(names()).toEqual(['Initech', 'Acme Corp', 'globex'])
  expect(nameHeader).toHaveAttribute('aria-sort', 'none')
})

test('empty state when nothing matches', async () => {
  const user = setup()
  await user.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.getByRole('status')).toHaveTextContent('Nothing matches your search')
})

test('empty state with no rows', () => {
  setup([])
  expect(screen.getByRole('status')).toHaveTextContent('No organizations yet')
})

test('each row has Edit and Delete', () => {
  setup()
  expect(screen.getByRole('button', { name: 'Edit Acme Corp' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Delete Acme Corp' })).toBeInTheDocument()
})

const listed = () => screen.getAllByRole('listitem').map((r) => r.textContent)

test('on small screens, a list is searched and sorted like the table', async () => {
  setWidth(375)
  const user = setup()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
  expect(listed()).toEqual(['Acme Corp', 'globex', 'Initech'])
  await user.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'Sort by value')
  expect(listed()).toEqual(['Initech', 'Acme Corp', 'globex'])
  await user.click(screen.getByRole('button', { name: 'Sort descending' }))
  expect(listed()).toEqual(['globex', 'Acme Corp', 'Initech'])
  await user.click(screen.getByRole('button', { name: 'Sort ascending' }))
  expect(listed()).toEqual(['Initech', 'Acme Corp', 'globex'])
  await user.type(screen.getByRole('searchbox'), 'GLOB')
  expect(listed()).toEqual(['globex'])
})

test('on small screens, the direction button works before a sort is chosen', async () => {
  setWidth(375)
  const user = setup()
  await user.click(screen.getByRole('button', { name: 'Sort descending' }))
  expect(listed()).toEqual(['Initech', 'globex', 'Acme Corp'])
})

test('a read-only person gets no Add, Edit or Delete', () => {
  setTestSession('viewer@acme.com', { role: 'readonly' })
  setup()
  expect(screen.queryByRole('button', { name: 'Add organization' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Edit Acme Corp' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete Acme Corp' })).not.toBeInTheDocument()
  expect(screen.getByText('Acme Corp')).toBeInTheDocument()
})

test('an empty table does not tell a read-only person to add one', () => {
  setTestSession('viewer@acme.com', { role: 'readonly' })
  setup([])
  expect(screen.getByRole('status')).toHaveTextContent('No organizations yet')
  expect(screen.getByRole('status')).not.toHaveTextContent('Add organization')
})
