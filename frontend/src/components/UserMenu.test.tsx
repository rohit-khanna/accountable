import { screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { chooseTheme, THEME_STORAGE_KEY } from '../lib/theme'
import { auth, TEST_EMAIL } from '../test-session'
import { fakeApi, makeCompanySettings, renderApp } from '../test-utils'

beforeEach(() => chooseTheme('system'))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const mode = () => document.documentElement.dataset.theme
const theme = (name: string) => screen.getByRole('menuitemradio', { name })

function show() {
  fakeApi({})
  const { user } = renderApp('/nowhere')
  return { user, button: screen.getByRole('button', { name: `Menu for ${TEST_EMAIL}` }) }
}

test('the button shows the initials, and the menu marks the current theme', async () => {
  const { user, button } = show()
  expect(button).toHaveTextContent('JD')
  await user.click(button)
  expect(screen.getByRole('menu')).toHaveTextContent(TEST_EMAIL)
  expect(theme('System')).toBeChecked()
  expect(theme('Light')).not.toBeChecked()
  await user.click(theme('Dark'))
  expect(mode()).toBe('dark')
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  await user.click(button)
  expect(theme('Dark')).toBeChecked()
  expect(theme('System')).not.toBeChecked()
})

test('works with the keyboard, and gives the focus back', async () => {
  const { user, button } = show()
  button.focus()
  await user.keyboard('{Enter}')
  expect(theme('Light')).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(theme('Dark')).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(mode()).toBe('dark')
  await user.keyboard('{Enter}{Escape}')
  await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
  expect(button).toHaveFocus()
})

test('signing out returns to the sign-in screen and keeps the theme', async () => {
  const { user, button } = show()
  await user.click(button)
  await user.click(theme('Dark'))
  await user.click(button)
  await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument()
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
})

test('Settings opens the company settings page', async () => {
  fakeApi({ 'GET /company-settings': makeCompanySettings() })
  const { user } = renderApp('/nowhere')
  await user.click(screen.getByRole('button', { name: `Menu for ${TEST_EMAIL}` }))
  await user.click(screen.getByRole('menuitem', { name: 'Settings' }))
  expect(await screen.findByRole('heading', { name: 'Settings', level: 1 })).toBeInTheDocument()
})
