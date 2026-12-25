import type { SearchGroup } from '../../components/SearchBox'
import { MoneyStatusChip } from '../components/Chips'
import type { QuoteSearchResult } from './types'

/** A quote's number with its deal and organization, and its status chip on the right. */
function content({ name, shown_status, deal_name, organization_name }: QuoteSearchResult) {
  return (
    <>
      <span className="finder-text">
        <span className="finder-name mono">{name}</span>{' '}
        <span className="finder-org">
          {deal_name} · {organization_name}
        </span>
      </span>{' '}
      <MoneyStatusChip status={shown_status} />
    </>
  )
}

export const SEARCH_GROUPS: SearchGroup<QuoteSearchResult>[] = [{ kind: 'quotes', label: 'Quotes', content }]
