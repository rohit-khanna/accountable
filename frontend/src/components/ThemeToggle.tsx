import { applyTheme, saveTheme, useTheme } from '../lib/theme'
import { MoonIcon, SunIcon } from './Icons'

/** Switches between light and dark mode. Its label names the mode it switches to. */
export default function ThemeToggle() {
  const theme = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  function toggle() {
    saveTheme(next)
    applyTheme(next)
  }
  return (
    <button type="button" className="nav-a theme-toggle" onClick={toggle}>
      {next === 'dark' ? <MoonIcon size={20} /> : <SunIcon size={20} />}
      <span>{next === 'dark' ? 'Dark mode' : 'Light mode'}</span>
    </button>
  )
}
