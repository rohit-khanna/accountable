import * as Menu from '@radix-ui/react-dropdown-menu'
import { Link } from 'react-router'
import { initials } from '../lib/people'
import { signOut } from '../lib/session'
import { chooseTheme, type ThemeChoice, useThemeChoice } from '../lib/theme'
import { CheckIcon, MoonIcon, SunIcon, SystemIcon } from './Icons'
import type { MenuLink } from './Layout'
import '../styles/user-menu.css'

const THEMES: { id: ThemeChoice; label: string; Icon: typeof SunIcon }[] = [
  { id: 'light', label: 'Light', Icon: SunIcon },
  { id: 'dark', label: 'Dark', Icon: MoonIcon },
  { id: 'system', label: 'System', Icon: SystemIcon },
]

/** The menu under the signed-in person's initials: the theme, the pages the areas add, and signing out. */
export default function UserMenu({ email, links }: { email: string; links: MenuLink[] }) {
  const theme = useThemeChoice()
  return (
    // A modal menu blocks clicks on the rest of the page, and signing out would remove it before it undoes that.
    <Menu.Root modal={false}>
      <Menu.Trigger className="initials" aria-label={`Menu for ${email}`}>
        {initials(email)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu user-menu" align="end" sideOffset={8}>
          <div className="user-menu-email">{email}</div>
          <Menu.RadioGroup
            aria-label="Theme"
            value={theme}
            onValueChange={(choice) => chooseTheme(choice as ThemeChoice)}
          >
            <Menu.Label className="menu-label">Theme</Menu.Label>
            {THEMES.map(({ id, label, Icon }) => (
              <Menu.RadioItem key={id} value={id} className="menu-item">
                <Icon size={16} />
                {label}
                <Menu.ItemIndicator className="user-menu-mark">
                  <CheckIcon size={16} />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Group className="user-menu-links">
            {links.map(({ to, label, Icon }) => (
              <Menu.Item key={to} asChild className="menu-item">
                <Link to={to}>
                  <Icon size={16} />
                  {label}
                </Link>
              </Menu.Item>
            ))}
          </Menu.Group>
          <Menu.Item className="menu-item user-menu-out" onSelect={() => void signOut()}>
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
