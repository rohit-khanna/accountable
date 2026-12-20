import { useQuery } from '@tanstack/react-query'
import { NavLink, Outlet, useLocation } from 'react-router'
import { api } from '../api'
import { fullDate, toLocalInput } from '../lib/format'
import { DashboardIcon, DealIcon, Logo, OrganizationIcon, PersonIcon, PipelineIcon } from './Icons'
import SearchBox from './SearchBox'
import UserMenu from './UserMenu'

const LINKS = [
  { to: '/', label: 'Dashboard', Icon: DashboardIcon, end: true },
  { to: '/organizations', label: 'Organizations', Icon: OrganizationIcon, end: false },
  { to: '/contacts', label: 'Contacts', Icon: PersonIcon, end: false },
  { to: '/deals', label: 'Deals', Icon: DealIcon, end: false },
  { to: '/pipeline', label: 'Pipeline', Icon: PipelineIcon, end: false },
]

export default function Layout({ email }: { email: string }) {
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
        <Today />
        <UserMenu email={email} />
      </header>
      <main className="main">
        <Outlet />
      </main>
    </>
  )
}

/** Today's date in the app's own time zone, US Eastern. */
function Today() {
  // Draws again on each change of page, so the date is right after midnight.
  useLocation()
  const { data } = useQuery({ queryKey: ['time-zones'], queryFn: api.timeZones })
  if (!data) return null
  const now = new Date()
  const [day] = toLocalInput(now, data.default).split('T')
  return (
    <time className="today" dateTime={day}>
      {fullDate(now, data.default)}
    </time>
  )
}
