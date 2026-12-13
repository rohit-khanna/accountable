import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** The inline script in index.html uses the same key: keep the two in step. */
export const THEME_STORAGE_KEY = 'accountable-theme'

/** The saved mode, or light if nothing valid is saved or storage is blocked. */
export function readSavedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage can be blocked, for example in some private modes. The mode then lasts until a reload.
  }
}

const listeners = new Set<() => void>()

/** Sets the mode on <html>, where the dark color tokens hang, and tells every useTheme hook. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  for (const listener of listeners) listener()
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

/** The current value of a color token, for places that cannot use var(), such as chart SVG attributes. */
export const readToken = (name: string): string =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim()
