import { Field, invalid } from '../../../components/FormDialog'
import { parsePrice, priceInput } from '../../../lib/cents'
import type { ProductChoice, QuoteDetail, QuoteInput } from '../types'

const PICK_MESSAGE = 'Pick a product from the list.'
const WHOLE_NUMBER = /^\d+$/

/** One line as the form holds it, with the text typed in. `key` tells React the lines apart. */
export interface LineState {
  key: number
  /** The id of a saved line, which keeps its product even if it was archived since. */
  id: number | null
  product_id: number | null
  quantity: string
  name: string
  description: string
  price: string
}

export interface DraftForm {
  valid_until: string
  note: string
  lines: LineState[]
}

let lastKey = 0
const nextKey = () => {
  lastKey += 1
  return lastKey
}

export const emptyLine = (): LineState => ({
  key: nextKey(),
  id: null,
  product_id: null,
  quantity: '1',
  name: '',
  description: '',
  price: '',
})

export const newForm = (validUntil: string): DraftForm => ({ valid_until: validUntil, note: '', lines: [] })

export function formFromQuote(quote: QuoteDetail): DraftForm {
  return {
    valid_until: quote.valid_until,
    note: quote.note ?? '',
    lines: quote.lines.map((line) => ({
      key: nextKey(),
      id: line.id,
      product_id: line.product_id,
      quantity: String(line.quantity),
      name: line.name,
      description: line.description ?? '',
      price: priceInput(line.unit_price_cents),
    })),
  }
}

/** What the form sends, and the errors found before sending it. A quantity that isn't a whole number is sent as
 * typed, so the backend's message shows beside it. */
export function toInput(form: DraftForm): { input: QuoteInput; errors: Record<string, string> } {
  const errors: Record<string, string> = {}
  const lines = form.lines.map((line, i) => {
    if (line.product_id === null) errors[`lines.${i}.product_id`] = PICK_MESSAGE
    const price = parsePrice(line.price)
    if ('error' in price) errors[`lines.${i}.unit_price_cents`] = price.error
    const quantity = line.quantity.trim()
    return {
      id: line.id,
      product_id: line.product_id ?? 0,
      quantity: WHOLE_NUMBER.test(quantity) ? Number(quantity) : quantity,
      name: line.name,
      description: line.description.trim() || null,
      unit_price_cents: 'cents' in price ? price.cents : 0,
    }
  })
  return { input: { valid_until: form.valid_until, note: form.note.trim() || null, lines }, errors }
}

/** A line with a product picked: its name, description and price come from the product, and can then be changed.
 * A saved line given another product is checked again, as a new line is. */
function pickProduct(line: LineState, product: ProductChoice): LineState {
  return {
    ...line,
    id: product.id === line.product_id ? line.id : null,
    product_id: product.id,
    name: product.name,
    description: product.description ?? '',
    price: priceInput(product.price_cents),
  }
}

interface Props {
  form: DraftForm
  onChange: (form: DraftForm) => void
  errors: Record<string, string>
  products: ProductChoice[]
  footer?: string
}

/** A draft's Valid until, lines and note. The product list shows active products, and a saved line's own product. */
export default function QuoteForm({ form, onChange, errors, products, footer }: Props) {
  const active = products.filter((p) => !p.archived)
  const setLine = (index: number, line: LineState) =>
    onChange({ ...form, lines: form.lines.map((old, i) => (i === index ? line : old)) })

  return (
    <section className="panel quote-form" aria-label="Quote details">
      {errors.form && (
        <p className="form-error" role="alert">
          {errors.form}
        </p>
      )}
      <Field id="quote-valid-until" label="Valid until" required error={errors.valid_until}>
        <input
          id="quote-valid-until"
          type="date"
          className="mono valid-until"
          value={form.valid_until}
          onChange={(e) => onChange({ ...form, valid_until: e.target.value })}
          {...invalid('quote-valid-until', errors.valid_until)}
        />
      </Field>
      <h2 className="lines-title">Lines</h2>
      {errors.lines && (
        <p className="form-error" role="alert">
          {errors.lines}
        </p>
      )}
      <ol className="quote-lines">
        {form.lines.map((line, i) => (
          <LineFields
            key={line.key}
            index={i}
            line={line}
            errors={errors}
            products={active}
            onChange={(changed) => setLine(i, changed)}
            onPick={(product) => setLine(i, pickProduct(line, product))}
            onRemove={() => onChange({ ...form, lines: form.lines.filter((_, j) => j !== i) })}
          />
        ))}
      </ol>
      <button type="button" className="btn" onClick={() => onChange({ ...form, lines: [...form.lines, emptyLine()] })}>
        Add line
      </button>
      <Field id="quote-note" label="Note" error={errors.note} wide>
        <textarea
          id="quote-note"
          value={form.note}
          onChange={(e) => onChange({ ...form, note: e.target.value })}
          {...invalid('quote-note', errors.note)}
        />
      </Field>
      {footer && <p className="sub">{footer}</p>}
    </section>
  )
}

interface LineProps {
  index: number
  line: LineState
  errors: Record<string, string>
  products: ProductChoice[]
  onChange: (line: LineState) => void
  onPick: (product: ProductChoice) => void
  onRemove: () => void
}

function LineFields({ index, line, errors, products, onChange, onPick, onRemove }: LineProps) {
  const id = (field: string) => `line-${line.key}-${field}`
  const error = (field: string) => errors[`lines.${index}.${field}`]
  // A saved line's product may be archived since, so it isn't in the list of active ones.
  const ownProductMissing = line.product_id !== null && !products.some((p) => p.id === line.product_id)
  return (
    <li className="quote-line" aria-label={`Line ${index + 1}`}>
      <Field id={id('product')} label="Product" error={error('product_id')}>
        <select
          id={id('product')}
          value={line.product_id ?? ''}
          onChange={(e) => {
            const product = products.find((p) => p.id === Number(e.target.value))
            if (product) onPick(product)
          }}
          {...invalid(id('product'), error('product_id'))}
        >
          <option value="">Pick a product</option>
          {ownProductMissing && <option value={line.product_id ?? ''}>{line.name} (archived)</option>}
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id={id('quantity')} label="Qty" error={error('quantity')}>
        <input
          id={id('quantity')}
          className="mono"
          inputMode="numeric"
          value={line.quantity}
          onChange={(e) => onChange({ ...line, quantity: e.target.value })}
          {...invalid(id('quantity'), error('quantity'))}
        />
      </Field>
      <Field id={id('price')} label="Unit price ($)" error={error('unit_price_cents')}>
        <input
          id={id('price')}
          className="mono"
          inputMode="decimal"
          value={line.price}
          onChange={(e) => onChange({ ...line, price: e.target.value })}
          {...invalid(id('price'), error('unit_price_cents'))}
        />
      </Field>
      <button type="button" className="btn small remove" onClick={onRemove} aria-label={`Remove line ${index + 1}`}>
        Remove
      </button>
      <Field id={id('name')} label="Name" error={error('name')} wide>
        <input
          id={id('name')}
          value={line.name}
          onChange={(e) => onChange({ ...line, name: e.target.value })}
          {...invalid(id('name'), error('name'))}
        />
      </Field>
      <Field id={id('description')} label="Description" error={error('description')} wide>
        <input
          id={id('description')}
          value={line.description}
          onChange={(e) => onChange({ ...line, description: e.target.value })}
        />
      </Field>
    </li>
  )
}
