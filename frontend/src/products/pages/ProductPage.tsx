import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Detail, NotFound, RecordHeader } from '../../components/RecordPage'
import { formatPrice } from '../../lib/cents'
import { useReadOnly } from '../../lib/session'
import { api } from '../api'
import { ArchivedChip } from '../components/Chips'
import { ProductDialog, useArchive } from '../components/ProductDialogs'

export default function ProductPage() {
  const id = Number(useParams().id)
  const { data, isError, isFetching } = useQuery({ queryKey: ['product', id], queryFn: () => api.product(id) })
  const [dialog, setDialog] = useState<ReactNode>(null)
  const { toggle, error } = useArchive()
  const readOnly = useReadOnly()
  const close = () => setDialog(null)
  if (isError) return <NotFound what="product" />
  if (!data) return <p className="loading">Loading...</p>

  // An archived product can't be edited until it is restored.
  const actions = data.archived ? (
    <button type="button" className="btn" onClick={() => toggle(data)} aria-label={`Restore ${data.name}`}>
      Restore
    </button>
  ) : (
    <>
      <button
        type="button"
        className="btn"
        onClick={() => setDialog(<ProductDialog product={data} onClose={close} />)}
        aria-label={`Edit ${data.name}`}
      >
        Edit
      </button>
      <button type="button" className="btn" onClick={() => toggle(data)} aria-label={`Archive ${data.name}`}>
        Archive
      </button>
    </>
  )

  return (
    <>
      <RecordHeader
        crumb={
          <Link to="/products" className="rec">
            Products
          </Link>
        }
        title={data.name}
        fetching={isFetching}
        actions={!readOnly && actions}
      >
        {data.archived && (
          <>
            {' '}
            <ArchivedChip />
          </>
        )}
      </RecordHeader>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <section className="panel">
        <h2 className="ph">Details</h2>
        <dl className="details">
          <Detail label="Unit price">
            <span className="mono">{formatPrice(data.price_cents)}</span>
          </Detail>
          <Detail label="Added by">{data.added_by}</Detail>
          <Detail label="Last changed by">{data.changed_by}</Detail>
          <Detail label="Description" wide>
            {data.description}
          </Detail>
        </dl>
      </section>
      {dialog}
    </>
  )
}
