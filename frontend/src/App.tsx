import { Route, Routes } from 'react-router'
import { MENU_LINKS as COMPANY_MENU_LINKS } from './company/links'
import SettingsPage from './company/pages/SettingsPage'
import Layout from './components/Layout'
import { PanelsProvider } from './components/Panels'
import SearchBox from './components/SearchBox'
import { LINKS as CRM_LINKS } from './crm/links'
import ContactPage from './crm/pages/ContactPage'
import Contacts from './crm/pages/Contacts'
import Dashboard from './crm/pages/Dashboard'
import DealPage from './crm/pages/DealPage'
import Deals from './crm/pages/Deals'
import OrganizationPage from './crm/pages/OrganizationPage'
import Organizations from './crm/pages/Organizations'
import Pipeline from './crm/pages/Pipeline'
import { CRM_SEARCH_GROUPS } from './crm/search'
import { useSession } from './lib/session'
import { moneyMenu, moneyPanels, moneyRoutes, moneySearchGroups } from './money/features'
import SignIn from './pages/SignIn'
import { LINKS as PRODUCT_LINKS } from './products/links'
import ProductPage from './products/pages/ProductPage'
import Products from './products/pages/Products'
import { SEARCH_GROUPS as PRODUCT_SEARCH_GROUPS } from './products/search'

// The groups of results in the search box, in the order it shows them.
const SEARCH_GROUPS = [...CRM_SEARCH_GROUPS, ...PRODUCT_SEARCH_GROUPS, ...moneySearchGroups()]
// The links in the top bar, area by area.
const LINKS = [...CRM_LINKS, ...PRODUCT_LINKS]
// The menus in the top bar after the links. Money is hidden until a feature adds a page.
const MENUS = [moneyMenu()]
// The panels other areas add to the CRM's pages.
const PANELS = moneyPanels()
// The pages in the user menu, area by area.
const MENU_LINKS = [...COMPANY_MENU_LINKS]

export default function App() {
  const email = useSession()
  // The address stays as it is, so its page opens after signing in.
  if (!email) return <SignIn />
  return (
    <PanelsProvider panels={PANELS}>
      <Routes>
        <Route
          element={
            <Layout
              email={email}
              links={LINKS}
              menus={MENUS}
              menuLinks={MENU_LINKS}
              search={<SearchBox groups={SEARCH_GROUPS} />}
            />
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="organizations" element={<Organizations />} />
          <Route path="organizations/:id" element={<OrganizationPage />} />
          <Route path="contacts" element={<Contacts />} />
          <Route path="contacts/:id" element={<ContactPage />} />
          <Route path="deals" element={<Deals />} />
          <Route path="deals/:id" element={<DealPage />} />
          <Route path="pipeline" element={<Pipeline />} />
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductPage />} />
          <Route path="settings" element={<SettingsPage />} />
          {moneyRoutes().map(({ path, element }) => (
            <Route key={path} path={path} element={element} />
          ))}
          <Route
            path="*"
            element={
              <div className="panel empty">
                <strong>Page not found</strong>Use the menu to find your way.
              </div>
            }
          />
        </Route>
      </Routes>
    </PanelsProvider>
  )
}
