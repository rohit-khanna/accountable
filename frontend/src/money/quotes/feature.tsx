import { QuoteIcon } from '../components/Icons'
import type { MoneyFeature } from '../feature'
import { DealQuotes, OrganizationQuotes } from './components/QuotePanel'
import NewQuotePage from './pages/NewQuotePage'
import QuotePage from './pages/QuotePage'
import Quotes from './pages/Quotes'
import { SEARCH_GROUPS } from './search'

/** What quotes add to the app. */
export const QUOTES: MoneyFeature = {
  links: [{ to: '/quotes', label: 'Quotes', Icon: QuoteIcon }],
  routes: [
    { path: 'quotes', element: <Quotes /> },
    { path: 'quotes/:id', element: <QuotePage /> },
    { path: 'deals/:id/quotes/new', element: <NewQuotePage /> },
  ],
  searchGroups: SEARCH_GROUPS,
  dealPanels: [DealQuotes],
  organizationPanels: [OrganizationQuotes],
  dashboardPanels: [],
}
