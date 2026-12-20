import { Route, Routes } from 'react-router'
import Layout from './components/Layout'
import { useSession } from './lib/session'
import ContactPage from './pages/ContactPage'
import Contacts from './pages/Contacts'
import Dashboard from './pages/Dashboard'
import DealPage from './pages/DealPage'
import Deals from './pages/Deals'
import OrganizationPage from './pages/OrganizationPage'
import Organizations from './pages/Organizations'
import Pipeline from './pages/Pipeline'
import SignIn from './pages/SignIn'

export default function App() {
  const email = useSession()
  // The address stays as it is, so its page opens after signing in.
  if (!email) return <SignIn />
  return (
    <Routes>
      <Route element={<Layout email={email} />}>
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
