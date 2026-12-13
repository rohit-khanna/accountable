import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { applyTheme, readSavedTheme, saveTheme, THEME_STORAGE_KEY, useTheme } from './theme'

afterEach(() => vi.restoreAllMocks())

describe('saved mode', () => {
  test('is light when nothing is saved', () => {
    expect(readSavedTheme()).toBe('light')
  })
  test('reads a saved dark mode back', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    expect(readSavedTheme()).toBe('dark')
  })
  test('treats an unknown value as light', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    expect(readSavedTheme()).toBe('light')
  })
  test('saveTheme writes the value and applyTheme sets it on <html>', () => {
    saveTheme('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
  test('falls back to light, without crashing, when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readSavedTheme()).toBe('light')
    expect(() => saveTheme('dark')).not.toThrow()
  })
})

test('useTheme re-renders a component when the mode changes', () => {
  const { result } = renderHook(() => useTheme())
  expect(result.current).toBe('light')
  act(() => applyTheme('dark'))
  expect(result.current).toBe('dark')
})
