import {
  type ColumnDef,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_text,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { type ReactNode, useMemo, useState } from 'react'
import { useNarrow } from '../lib/narrow'
import { useReadOnly } from '../lib/session'
import { PlusIcon, SearchIcon } from './Icons'

export interface Column<T> {
  id: string
  header: string
  /** The value searched, and sorted unless sortValue is given. */
  value: (row: T) => string | number | null
  /** A value to sort by instead, such as a stage's place in the order. */
  sortValue?: (row: T) => number
  /** What the cell shows; the value when left out. */
  cell?: (row: T) => ReactNode
  numeric?: boolean
  /** Text columns are searched; set false to leave one out. */
  searchable?: boolean
}

/** Each row's buttons: Edit and Delete, buttons of the page's own, such as Archive and Restore, or none. */
type RowButtons<T> =
  | { onEdit: (row: T) => void; onDelete: (row: T) => void; actions?: never }
  | { actions: (row: T) => ReactNode; onEdit?: never; onDelete?: never }
  | { actions?: never; onEdit?: never; onDelete?: never }

type Props<T extends { id: number }> = RowButtons<T> & {
  label: string
  rows: T[]
  columns: Column<T>[]
  /** What a record shows in the list that replaces the table on small screens. Its first link opens the record. */
  item: (row: T) => ReactNode
  /** The Add button. A list whose records are made elsewhere, such as quotes and invoices, has none. */
  addLabel?: string
  onAdd?: () => void
  rowName: (row: T) => string
  /** Extra controls beside the search box, such as a filter. */
  tools?: ReactNode
  /** The column the rows start sorted by, when it isn't the first one, in which the server sends them. */
  initialSort?: { id: string; desc: boolean }
  /** What the empty state says under its title. It says to use the Add button when left out. */
  emptyText?: string
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, basic: sortFn_basic },
})

/** What an empty table says: the page's own text, or how to add the first record if there is an Add button. */
function emptyMessage(emptyText: string | undefined, addLabel: string | undefined) {
  if (emptyText) return emptyText
  return addLabel ? `Use "${addLabel}" to add the first one.` : ''
}

/** Shared table: search, sort, add, edit, delete and an empty state. On small screens it is a list. */
export default function DataTable<T extends { id: number }>(props: Props<T>) {
  const { label, rows, columns, item, addLabel, rowName, tools, initialSort, emptyText } = props
  // A read-only person gets no buttons that change data (see docs/specs/sign-in.md).
  const readOnly = useReadOnly()
  const onAdd = readOnly ? undefined : props.onAdd
  const hasButtons = !readOnly && Boolean(props.actions || props.onEdit)
  const [search, setSearch] = useState('')
  const narrow = useNarrow()

  const defs = useMemo(
    () =>
      columns.map(
        (c): ColumnDef<typeof features, T, unknown> => ({
          id: c.id,
          header: c.header,
          accessorFn: (row) => (c.sortValue ? c.sortValue(row) : (c.value(row) ?? (c.numeric ? null : ''))),
          sortFn: c.numeric || c.sortValue ? 'basic' : 'text',
          sortUndefined: 'last',
          cell: ({ row }) => (c.cell ? c.cell(row.original) : c.value(row.original)),
        }),
      ),
    [columns],
  )
  const numeric = new Set(columns.filter((c) => c.numeric).map((c) => c.id))

  // Search runs over the text columns, ignoring case.
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase()
    if (!words) return rows
    const searched = columns.filter((c) => !c.numeric && c.searchable !== false)
    return rows.filter((r) =>
      searched.some((c) =>
        String(c.value(r) ?? '')
          .toLowerCase()
          .includes(words),
      ),
    )
  }, [rows, columns, search])

  const table = useTable({
    features,
    columns: defs,
    data: shown,
    enableSortingRemoval: false,
    sortDescFirst: false,
    initialState: { sorting: initialSort ? [initialSort] : [] },
  })

  const visible = table.getRowModel().rows
  // Records come from the server in name order, which is the first column, unless the table starts sorted.
  const sortedBy = columns.find((c) => table.getColumn(c.id)?.getIsSorted())?.id ?? columns[0].id

  return (
    <section className="panel" aria-label={label}>
      <div className="table-tools">
        <label className="search">
          <SearchIcon size={16} />
          <span className="sr-only">Search {label.toLowerCase()}</span>
          <input
            type="search"
            placeholder={`Search ${label.toLowerCase()}`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {tools}
        {onAdd && (
          <div className="tools-end">
            <button type="button" className="btn primary" onClick={onAdd}>
              <PlusIcon size={16} />
              {addLabel}
            </button>
          </div>
        )}
        {narrow && (
          <SortControls
            columns={columns}
            sortedBy={sortedBy}
            descending={table.getColumn(sortedBy)?.getIsSorted() === 'desc'}
            onSort={(id, descending) => table.getColumn(id)?.toggleSorting(descending)}
          />
        )}
      </div>
      {narrow ? (
        visible.length > 0 && (
          <ul className="records" aria-label={`List of ${label.toLowerCase()}`}>
            {visible.map((row) => (
              <li key={row.id}>{item(row.original)}</li>
            ))}
          </ul>
        )
      ) : (
        <table className="data">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => (
                  <SortableHeader
                    key={header.id}
                    label={String(header.column.columnDef.header)}
                    sorted={header.column.getIsSorted()}
                    numeric={numeric.has(header.column.id)}
                    onSort={header.column.getToggleSortingHandler()}
                  />
                ))}
                {hasButtons && (
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            ))}
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className={numeric.has(cell.column.id) ? 'num' : undefined}>
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
                {hasButtons && (
                  <td className="row-actions">
                    {props.actions ? (
                      props.actions(row.original)
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => props.onEdit?.(row.original)}
                          aria-label={`Edit ${rowName(row.original)}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn small danger"
                          onClick={() => props.onDelete?.(row.original)}
                          aria-label={`Delete ${rowName(row.original)}`}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {visible.length === 0 && (
        <div className="empty" role="status">
          <strong>{rows.length === 0 ? `No ${label.toLowerCase()} yet` : 'Nothing matches your search'}</strong>
          {rows.length === 0
            ? emptyMessage(emptyText, onAdd && addLabel)
            : 'Try a different word, or clear the search.'}
        </div>
      )}
      {visible.length > 0 && (
        <p className="row-count">
          Showing {visible.length} of {rows.length}
        </p>
      )}
    </section>
  )
}

/** Stands in for the column headings when the table is a list. */
function SortControls({
  columns,
  sortedBy,
  descending,
  onSort,
}: {
  columns: { id: string; header: string }[]
  sortedBy: string
  descending: boolean
  onSort: (id: string, descending: boolean) => void
}) {
  return (
    <div className="sort">
      <select aria-label="Sort by" value={sortedBy} onChange={(e) => onSort(e.target.value, false)}>
        {columns.map((c) => (
          <option key={c.id} value={c.id}>
            Sort by {c.header.toLowerCase()}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn"
        aria-label={descending ? 'Sort ascending' : 'Sort descending'}
        onClick={() => onSort(sortedBy, !descending)}
      >
        {descending ? SORT_ARROW.desc : SORT_ARROW.asc}
      </button>
    </div>
  )
}

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const
const SORT_ARROW = { asc: '↑', desc: '↓' } as const

/** A column header that sorts the table when clicked, with its direction shown and announced. */
function SortableHeader({
  label,
  sorted,
  numeric,
  onSort,
}: {
  label: string
  sorted: false | 'asc' | 'desc'
  numeric: boolean
  onSort: ((event: unknown) => void) | undefined
}) {
  return (
    <th className={numeric ? 'num' : undefined} aria-sort={sorted ? ARIA_SORT[sorted] : 'none'}>
      <button type="button" onClick={onSort}>
        {label}
        <span aria-hidden="true">{sorted ? SORT_ARROW[sorted] : ''}</span>
      </button>
    </th>
  )
}
