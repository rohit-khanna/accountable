import type { NavMenu } from '../components/Layout'
import type { Panels } from '../components/Panels'
import { BILLS } from './bills/feature'
import DocumentsPanel from './components/DocumentsPanel'
import { MoneyIcon } from './components/Icons'
import type { MoneyFeature } from './feature'
import { INVOICES } from './invoices/feature'
import { QUOTES } from './quotes/feature'

/** In the order quotes, invoices, bills, the order of the menu, search groups and panels. */
export const FEATURES: MoneyFeature[] = [QUOTES, INVOICES, BILLS]

/** The Money menu in the top bar. It is hidden while no feature has a page. */
export function moneyMenu(features: MoneyFeature[] = FEATURES): NavMenu {
  return { label: 'Money', Icon: MoneyIcon, links: features.flatMap((f) => f.links) }
}

export const moneyRoutes = (features: MoneyFeature[] = FEATURES) => features.flatMap((f) => f.routes)

export const moneySearchGroups = (features: MoneyFeature[] = FEATURES) => features.flatMap((f) => f.searchGroups)

export function moneyPanels(features: MoneyFeature[] = FEATURES): Panels {
  return {
    dealPanels: features.flatMap((f) => f.dealPanels),
    organizationPanels: features.flatMap((f) => f.organizationPanels),
    dashboardPanels: features.flatMap((f) => f.dashboardPanels),
    // How quotes and invoices look belongs to the money area as a whole, not to one feature.
    settingsPanels: [DocumentsPanel],
  }
}
