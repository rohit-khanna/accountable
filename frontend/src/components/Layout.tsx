import { NavLink, Outlet } from 'react-router'
import { usePhone } from '../lib/narrow'
import { DashboardIcon, DealIcon, Logo, OrganizationIcon, PersonIcon, PipelineIcon } from './Icons'
import SearchBox from './SearchBox'
import Today from './Today'
import UserMenu from './UserMenu'

const LINKS = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon, end: true },
  { to: '/organizations', label: 'Organizations', Icon: OrganizationIcon, end: false },
  { to: '/contacts', label: 'Contacts', Icon: PersonIcon, end: false },
  { to: '/deals', label: 'Deals', Icon: DealIcon, end: false },
  { to: '/pipeline', label: 'Pipeline', Icon: PipelineIcon, end: false },
]

export default function Layout({ email }: { email: string }) {
  const phone = usePhone()
  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="mark" aria-label="Accountable, go to the dashboard">
          <Logo />
          <span>Accountable</span>
        </NavLink>
        <nav aria-label="Main" className="nav">
          {LINKS.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-a${isActive ? ' on' : ''}`}>
              <Icon size={18} />
              <span data-label={label}>{label}</span>
            </NavLink>
          ))}
        </nav>
        <SearchBox />
        {/* A phone has no room for the date here, so the Dashboard shows it. */}
        {!phone && <Today />}
        <UserMenu email={email} />
      </header>
      <main className="main">
        <Outlet />
      </main>
    </>
  )
}
