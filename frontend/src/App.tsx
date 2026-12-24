import { Route, Routes } from 'react-router'
import Layout from './components/Layout'
import SearchBox from './crm/components/SearchBox'
import { LINKS } from './crm/links'
import ContactPage from './crm/pages/ContactPage'
import Contacts from './crm/pages/Contacts'
import Dashboard from './crm/pages/Dashboard'
import DealPage from './crm/pages/DealPage'
import Deals from './crm/pages/Deals'
import OrganizationPage from './crm/pages/OrganizationPage'
import Organizations from './crm/pages/Organizations'
import Pipeline from './crm/pages/Pipeline'
import { useSession } from './lib/session'
import SignIn from './pages/SignIn'

export default function App() {
  const email = useSession()
  // The address stays as it is, so its page opens after signing in.
  if (!email) return <SignIn />
  return (
    <Routes>
      <Route element={<Layout email={email} links={LINKS} search={<SearchBox />} />}>
        <Route index element={<Dashboard />} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="organizations/:id" element={<OrganizationPage />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="contacts/:id" element={<ContactPage />} />
        <Route path="deals" element={<Deals />} />
        <Route path="deals/:id" element={<DealPage />} />
        <Route path="pipeline" element={<Pipeline />} />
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
  )
}
