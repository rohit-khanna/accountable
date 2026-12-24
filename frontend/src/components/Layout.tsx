import type { ComponentType, ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { usePhone } from '../lib/narrow'
import { type IconProps, Logo } from './Icons'
import Today from './Today'
import UserMenu from './UserMenu'

/** A link in the top bar. `end` makes it active only on its own address, not on the ones below it. */
export interface NavItem {
  to: string
  label: string
  Icon: ComponentType<IconProps>
  end: boolean
}

/** An item in the user menu that opens a page. */
export interface MenuLink {
  to: string
  label: string
  Icon: ComponentType<IconProps>
}

/** The page shell. Each area gives it its links, its menu items and the search box, so the shell names no area. */
export default function Layout({
  email,
  links,
  menuLinks,
  search,
}: {
  email: string
  links: NavItem[]
  menuLinks: MenuLink[]
  search: ReactNode
}) {
  const phone = usePhone()
  return (
    <>
      <header className="topbar">
        <NavLink to="/" className="mark" aria-label="Accountable, go to the dashboard">
          <Logo />
          <span>Accountable</span>
        </NavLink>
        <nav aria-label="Main" className="nav">
          {links.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-a${isActive ? ' on' : ''}`}>
              <Icon size={18} />
              <span data-label={label}>{label}</span>
            </NavLink>
          ))}
        </nav>
        {search}
        {/* A phone has no room for the date here, so the Dashboard shows it. */}
        {!phone && <Today />}
        <UserMenu email={email} links={menuLinks} />
      </header>
      <main className="main">
        <Outlet />
      </main>
    </>
  )
}
