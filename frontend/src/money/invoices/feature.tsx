import type { MoneyFeature } from '../feature'
import DealInvoicesPanel from './components/DealInvoicesPanel'
import { InvoiceIcon } from './components/Icons'
import OrganizationInvoicesPanel from './components/OrganizationInvoicesPanel'
import OwedPanel from './components/OwedPanel'
import PaymentsPanel from './components/PaymentsPanel'
import InvoicePage from './pages/InvoicePage'
import Invoices from './pages/Invoices'
import { INVOICE_SEARCH_GROUPS } from './search'

/** What invoices add to the app: the Invoices page in the Money menu, each invoice's page, a search group, and
 * panels on deals, organizations and the dashboard. */
export const INVOICES: MoneyFeature = {
  links: [{ to: '/invoices', label: 'Invoices', Icon: InvoiceIcon }],
  routes: [
    { path: 'invoices', element: <Invoices /> },
    { path: 'invoices/:id', element: <InvoicePage /> },
  ],
  searchGroups: INVOICE_SEARCH_GROUPS,
  dealPanels: [DealInvoicesPanel],
  organizationPanels: [OrganizationInvoicesPanel],
  dashboardPanels: [OwedPanel, PaymentsPanel],
}
