import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link } from 'react-router'
import DataTable, { type Column } from '../../components/DataTable'
import PageTitle from '../../components/PageTitle'
import { formatPrice } from '../../lib/cents'
import { api } from '../api'
import { ArchivedChip } from '../components/Chips'
import { ProductDialog, useArchive } from '../components/ProductDialogs'
import type { Product } from '../types'

const name = (p: Product) => (
  <>
    <Link className="rec" to={`/products/${p.id}`}>
      {p.name}
    </Link>
    {p.archived && (
      <>
        {' '}
        <ArchivedChip />
      </>
    )}
  </>
)

const columns: Column<Product>[] = [
  { id: 'name', header: 'Name', value: (p) => p.name, cell: name },
  { id: 'description', header: 'Description', value: (p) => p.description },
  {
    id: 'price',
    header: 'Unit price',
    value: (p) => formatPrice(p.price_cents),
    sortValue: (p) => p.price_cents,
    numeric: true,
  },
]

// The list's grid puts odd items on the left and even ones on the right, so the chip goes last, under the price.
const item = (p: Product) => (
  <>
    <Link to={`/products/${p.id}`}>{p.name}</Link>
    <span className="mono">{formatPrice(p.price_cents)}</span>
    <span className="sub">{p.description}</span>
    {p.archived && <ArchivedChip />}
  </>
)

export default function Products() {
  const { data, isFetching } = useQuery({ queryKey: ['products'], queryFn: api.products })
  const [showArchived, setShowArchived] = useState(false)
  const [dialog, setDialog] = useState<ReactNode>(null)
  const { toggle, error } = useArchive()
  const close = () => setDialog(null)
  const rows = (data ?? []).filter((p) => showArchived || !p.archived)

  const archivedToggle = (
    <fieldset className="segmented" aria-label="Archived products">
      <button type="button" aria-pressed={showArchived} onClick={() => setShowArchived(!showArchived)}>
        Show archived
      </button>
    </fieldset>
  )

  // An archived product can only be restored. An active one can be edited or archived.
  const actions = (p: Product) =>
    p.archived ? (
      <button type="button" className="btn small" onClick={() => toggle(p)} aria-label={`Restore ${p.name}`}>
        Restore
      </button>
    ) : (
      <>
        <button
          type="button"
          className="btn small"
          onClick={() => setDialog(<ProductDialog product={p} onClose={close} />)}
          aria-label={`Edit ${p.name}`}
        >
          Edit
        </button>
        <button type="button" className="btn small" onClick={() => toggle(p)} aria-label={`Archive ${p.name}`}>
          Archive
        </button>
      </>
    )

  return (
    <>
      <div className="page-h">
        <PageTitle fetching={isFetching}>Products</PageTitle>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {data ? (
        <DataTable
          label="Products"
          rows={rows}
          columns={columns}
          item={item}
          tools={archivedToggle}
          addLabel="Add product"
          rowName={(p) => p.name}
          onAdd={() => setDialog(<ProductDialog onClose={close} />)}
          actions={actions}
        />
      ) : (
        <p className="loading">Loading products...</p>
      )}
      {dialog}
    </>
  )
}
