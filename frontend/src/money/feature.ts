import type { ComponentType, ReactNode } from 'react'
import type { MenuLink } from '../components/Layout'
import type { DealPanelProps, OrganizationPanelProps } from '../components/Panels'
import type { SearchGroup } from '../components/SearchBox'

/** What one money feature, such as quotes, adds to the app. Each fills in its own feature.tsx,
 * so a feature edits only its own folder. */
export interface MoneyFeature {
  /** Its pages in the Money menu. */
  links: MenuLink[]
  routes: { path: string; element: ReactNode }[]
  // biome-ignore lint/suspicious/noExplicitAny: each feature's group has its own result type
  searchGroups: SearchGroup<any>[]
  dealPanels: ComponentType<DealPanelProps>[]
  organizationPanels: ComponentType<OrganizationPanelProps>[]
  dashboardPanels: ComponentType[]
}

export const EMPTY_FEATURE: MoneyFeature = {
  links: [],
  routes: [],
  searchGroups: [],
  dealPanels: [],
  organizationPanels: [],
  dashboardPanels: [],
}
