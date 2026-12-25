import type { SearchGroup } from '../../components/SearchBox'
import { MoneyStatusChip } from '../components/Chips'
import type { InvoiceSearchResult } from './types'

/** An invoice's number with its organization beside it, and its status chip on the right. */
function content({ number, organization_name, status }: InvoiceSearchResult) {
  return (
    <>
      <span className="finder-text">
        <span className="finder-name mono">{number}</span> <span className="finder-org">{organization_name}</span>
      </span>{' '}
      <MoneyStatusChip status={status} />
    </>
  )
}

export const INVOICE_SEARCH_GROUPS: SearchGroup<InvoiceSearchResult>[] = [
  { kind: 'invoices', label: 'Invoices', content },
]
