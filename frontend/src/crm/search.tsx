import type { SearchGroup } from '../components/SearchBox'
import { StageChip } from './components/Chips'
import type { CrmSearchResult } from './types'

/** A result's name, with its organization beside it, or under it when a deal's stage takes the right side. */
function content({ name, organization_name, stage }: CrmSearchResult) {
  const organization = organization_name && <span className="finder-org">{organization_name}</span>
  return (
    <>
      <span className="finder-text">
        <span className="finder-name">{name}</span> {stage && organization}
      </span>{' '}
      {stage ? <StageChip stage={stage} /> : organization}
    </>
  )
}

export const CRM_SEARCH_GROUPS: SearchGroup<CrmSearchResult>[] = [
  { kind: 'organizations', label: 'Organizations', content },
  { kind: 'contacts', label: 'Contacts', content },
  { kind: 'deals', label: 'Deals', content },
]
