import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'
/** What a person can pick. System follows the device's setting. */
export type ThemeChoice = Theme | 'system'

/** The inline script in index.html uses the same key and the same rules: keep the two in step. */
export const THEME_STORAGE_KEY = 'accountable-theme'
const DEVICE_IS_DARK = '(prefers-color-scheme: dark)'

/** The saved choice, or System if nothing valid is saved or storage is blocked. */
function readSavedChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

let choice: ThemeChoice = 'system'
const listeners = new Set<() => void>()

/** Sets the mode on <html>, where the dark color tokens hang, and tells every hook. */
function apply() {
  const deviceTheme = window.matchMedia(DEVICE_IS_DARK).matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = choice === 'system' ? deviceTheme : choice
  for (const listener of listeners) listener()
}

/** Applies the saved choice, and follows the device from now on. Returns a function that stops following. */
export function startTheme() {
  choice = readSavedChoice()
  apply()
  const device = window.matchMedia(DEVICE_IS_DARK)
  // With Light or Dark chosen, applying again changes nothing.
  device.addEventListener('change', apply)
  return () => device.removeEventListener('change', apply)
}

export function chooseTheme(next: ThemeChoice) {
  choice = next
  apply()
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    // Storage can be blocked, for example in some private modes. The choice then lasts until a reload.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

/** The current mode. Components that use it re-render when it changes. */
export const useTheme = (): Theme => useSyncExternalStore(subscribe, currentTheme)

/** What the person chose: Light, Dark or System. */
export const useThemeChoice = (): ThemeChoice => useSyncExternalStore(subscribe, () => choice)

/** The current value of a color token, for places that cannot use var(), such as chart SVG attributes. */
export const readToken = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()
