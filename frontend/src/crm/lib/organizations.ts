import type { OrganizationType } from '../types'

export const ORGANIZATION_TYPES: { id: OrganizationType; label: string }[] = [
  { id: 'customer', label: 'Customer' },
  { id: 'supplier', label: 'Supplier' },
  { id: 'both', label: 'Both' },
]

export const typeLabel = (type: OrganizationType) => ORGANIZATION_TYPES.find((t) => t.id === type)?.label ?? type

/** A supplier only sends us bills, so it can't have deals. */
export const canHaveDeals = (o: { type: OrganizationType }) => o.type !== 'supplier'
