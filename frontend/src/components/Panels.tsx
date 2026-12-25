import { type ComponentType, createContext, type ReactNode, useContext } from 'react'

/** What a deal page tells the panels other areas add to it. */
export interface DealPanelProps {
  deal: { id: number; name: string; stage: string; value: number; organization_id: number }
}

/** What an organization page tells the panels other areas add to it. */
export interface OrganizationPanelProps {
  organization: { id: number; name: string; type: 'customer' | 'supplier' | 'both' }
}

/** Panels other areas add to the CRM's and the Settings pages, so those never import them.
 * Each panel loads its own data. */
export interface Panels {
  dealPanels: ComponentType<DealPanelProps>[]
  organizationPanels: ComponentType<OrganizationPanelProps>[]
  /** Drawn in the dashboard's Money section, which is hidden while there are none. */
  dashboardPanels: ComponentType[]
  /** Drawn on the Settings page, under "Company details". */
  settingsPanels: ComponentType[]
}

const NO_PANELS: Panels = { dealPanels: [], organizationPanels: [], dashboardPanels: [], settingsPanels: [] }
const PanelsContext = createContext<Panels>(NO_PANELS)

export function PanelsProvider({ panels, children }: { panels: Partial<Panels>; children: ReactNode }) {
  return <PanelsContext.Provider value={{ ...NO_PANELS, ...panels }}>{children}</PanelsContext.Provider>
}

export const usePanels = () => useContext(PanelsContext)
