import { type FormEvent, useState } from 'react'
import { errorsFrom, Field, FormButtons, invalid } from '../../components/FormDialog'
import { parsePrice, priceInput } from '../../lib/cents'
import type { Product, ProductInput } from '../types'

interface Props {
  product?: Product
  save: (input: ProductInput) => Promise<unknown>
  onCancel: () => void
}

export default function ProductForm({ product, save, onCancel }: Props) {
  const [name, setName] = useState(product?.name ?? '')
  const [price, setPrice] = useState(product ? priceInput(product.price_cents) : '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = parsePrice(price)
    const found: Record<string, string> = {}
    if (!name.trim()) found.name = 'Enter a name.'
    if ('error' in parsed) found.price_cents = parsed.error
    if (Object.keys(found).length > 0 || 'error' in parsed) return setErrors(found)
    setBusy(true)
    try {
      await save({ name: name.trim(), description: description.trim() || null, price_cents: parsed.cents })
    } catch (err) {
      setErrors(errorsFrom(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {errors.form && <p className="form-error">{errors.form}</p>}
      <Field id="product-name" label="Name" required error={errors.name} wide>
        <input
          id="product-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          {...invalid('product-name', errors.name)}
        />
      </Field>
      <Field id="product-price" label="Unit price ($)" required error={errors.price_cents} wide>
        <input
          id="product-price"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          {...invalid('product-price', errors.price_cents)}
        />
      </Field>
      <Field id="product-description" label="Description" wide>
        <textarea id="product-description" value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <FormButtons onCancel={onCancel} busy={busy} />
    </form>
  )
}
