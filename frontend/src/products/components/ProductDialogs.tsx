import { useState } from 'react'
import FormDialog from '../../components/FormDialog'
import { useRefresh, useSave } from '../../lib/save'
import { api } from '../api'
import ProductForm from '../forms/ProductForm'
import type { Product } from '../types'

export function ProductDialog({ product, onClose }: { product?: Product; onClose: () => void }) {
  const { record, formKey, save, conflict } = useSave(product, onClose)
  return (
    <FormDialog open title={record ? `Edit ${record.name}` : 'Add product'} onClose={onClose} conflict={conflict}>
      <ProductForm
        key={formKey}
        product={record}
        onCancel={onClose}
        save={(input) =>
          save((version) => (record ? api.updateProduct(record.id, input, version) : api.createProduct(input)))
        }
      />
    </FormDialog>
  )
}

/** Archives an active product or restores an archived one, then loads the data again. Says why if it fails. */
export function useArchive() {
  const refresh = useRefresh()
  const [error, setError] = useState<string | null>(null)
  async function toggle(product: Product) {
    setError(null)
    try {
      await (product.archived ? api.restoreProduct(product.id) : api.archiveProduct(product.id))
    } catch (err) {
      setError((err as Error).message)
    }
    await refresh()
  }
  return { toggle, error }
}
