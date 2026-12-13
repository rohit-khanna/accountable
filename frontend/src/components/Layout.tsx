import { NavLink, Outlet } from 'react-router'
import { DashboardIcon, DealIcon, Logo, OrganizationIcon, PersonIcon, PipelineIcon } from './Icons'
import ThemeToggle from './ThemeToggle'

const LINKS = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon, end: true },
  { to: '/organizations', label: 'Organizations', Icon: OrganizationIcon, end: false },
  { to: '/contacts', label: 'Contacts', Icon: PersonIcon, end: false },
  { to: '/deals', label: 'Deals', Icon: DealIcon, end: false },
  { to: '/pipeline', label: 'Pipeline', Icon: PipelineIcon, end: false },
]

export default function Layout() {
  return (
    <div className="shell">
      <aside className="rail">
        <NavLink to="/" className="mark" aria-label="Accountable, go to the dashboard">
          <Logo />
          <span className="wm">Accountable</span>
        </NavLink>
        <nav aria-label="Main" className="nav">
          {LINKS.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-a${isActive ? ' on' : ''}`}>
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <ThemeToggle />
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
