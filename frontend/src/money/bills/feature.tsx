import type { MoneyFeature } from '../feature'
import BillsDashboard from './components/BillsDashboard'
import { BillIcon } from './components/Icons'
import SupplierBills from './components/SupplierBills'
import BillPage from './pages/BillPage'
import Bills from './pages/Bills'

/** What bills add to the app: the Bills page, a bill's page, the supplier's panel and the dashboard panels. */
export const BILLS: MoneyFeature = {
  links: [{ to: '/bills', label: 'Bills', Icon: BillIcon }],
  routes: [
    { path: 'bills', element: <Bills /> },
    { path: 'bills/:id', element: <BillPage /> },
  ],
  searchGroups: [],
  dealPanels: [],
  organizationPanels: [SupplierBills],
  dashboardPanels: [BillsDashboard],
}
