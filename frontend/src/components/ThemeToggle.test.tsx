import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { THEME_STORAGE_KEY } from '../lib/theme'
import ThemeToggle from './ThemeToggle'

const mode = () => document.documentElement.dataset.theme

test('in light mode the button offers dark mode', () => {
  render(<ThemeToggle />)
  expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
})

test('clicking switches to dark, saves it, and then offers light; clicking again goes back', async () => {
  const user = userEvent.setup()
  render(<ThemeToggle />)
  await user.click(screen.getByRole('button', { name: 'Dark mode' }))
  expect(mode()).toBe('dark')
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  await user.click(screen.getByRole('button', { name: 'Light mode' }))
  expect(mode()).toBe('light')
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument()
})

test('works with Enter and Space', async () => {
  const user = userEvent.setup()
  render(<ThemeToggle />)
  await user.tab()
  await user.keyboard('{Enter}')
  expect(mode()).toBe('dark')
  await user.keyboard(' ')
  expect(mode()).toBe('light')
})
