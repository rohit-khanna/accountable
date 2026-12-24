import type { SearchGroup } from '../components/SearchBox'
import { formatPrice } from '../lib/cents'
import { ArchivedChip } from './components/Chips'
import type { ProductSearchResult } from './types'

/** A product's name with its price, and the chip on the right if it is archived. */
function content({ name, price_cents, archived }: ProductSearchResult) {
  return (
    <>
      <span className="finder-text">
        <span className="finder-name">{name}</span> <span className="finder-org mono">{formatPrice(price_cents)}</span>
      </span>{' '}
      {archived && <ArchivedChip />}
    </>
  )
}

export const SEARCH_GROUPS: SearchGroup<ProductSearchResult>[] = [{ kind: 'products', label: 'Products', content }]
