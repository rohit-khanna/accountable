import * as Menu from '@radix-ui/react-dropdown-menu'
import type { ComponentType, ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useCompact, usePhone } from '../lib/narrow'
import { useReadOnly } from '../lib/session'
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

/** A menu in the top bar after the links, such as Money, which opens a list of an area's pages. */
export interface NavMenu {
  label: string
  Icon: ComponentType<IconProps>
  links: MenuLink[]
}

/** A menu that looks like a link, and is highlighted while one of its pages is open. One with no pages isn't drawn. */
function NavMenuButton({ label, Icon, links }: NavMenu) {
  const { pathname } = useLocation()
  const compact = useCompact()
  if (links.length === 0) return null
  const on = links.some(({ to }) => pathname === to || pathname.startsWith(`${to}/`))
  // Below 1440 px it is an icon only, to leave room in the top bar. The label still names it.
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className={`nav-a${on ? ' on' : ''}`} aria-label={label} title={compact ? label : undefined}>
        <Icon size={18} />
        {!compact && <span data-label={label}>{label}</span>}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="start" sideOffset={6}>
          {links.map(({ to, label: linkLabel, Icon: LinkIcon }) => (
            <Menu.Item key={to} asChild className="menu-item">
              <Link to={to}>
                <LinkIcon size={16} />
                {linkLabel}
              </Link>
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** The page shell. Each area gives it its links, its menus, its user menu items and the search box,
 * so the shell names no area. */
export default function Layout({
  email,
  links,
  menus = [],
  menuLinks,
  search,
}: {
  email: string
  links: NavItem[]
  menus?: NavMenu[]
  menuLinks: MenuLink[]
  search: ReactNode
}) {
  const phone = usePhone()
  const readOnly = useReadOnly()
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
          {menus.map((menu) => (
            <NavMenuButton key={menu.label} {...menu} />
          ))}
        </nav>
        {search}
        {/* A phone has no room for the date here, so the Dashboard shows it. */}
        {!phone && <Today />}
        {readOnly && <span className="read-only-note">Read-only</span>}
        <UserMenu email={email} links={menuLinks} />
      </header>
      <main className="main">
        <Outlet />
      </main>
    </>
  )
}
