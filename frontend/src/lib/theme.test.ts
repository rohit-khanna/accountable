import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { chooseTheme, startTheme, THEME_STORAGE_KEY, useTheme, useThemeChoice } from './theme'

let deviceIsDark = false
let stop = () => {}
const followers = new Set<() => void>()
const mode = () => document.documentElement.dataset.theme

/** The person changes their device's setting. */
function setDevice(dark: boolean) {
  deviceIsDark = dark
  act(() => {
    for (const follow of followers) follow()
  })
}

function start(saved?: string) {
  if (saved) localStorage.setItem(THEME_STORAGE_KEY, saved)
  stop = startTheme()
}

beforeEach(() => {
  deviceIsDark = false
  vi.stubGlobal('matchMedia', () => ({
    matches: deviceIsDark,
    addEventListener: (_type: string, follow: () => void) => followers.add(follow),
    removeEventListener: (_type: string, follow: () => void) => followers.delete(follow),
  }))
})
afterEach(() => {
  stop()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('System', () => {
  test.each([undefined, 'system', 'purple'])('is the choice when %s is saved, and follows the device', (saved) => {
    start(saved)
    expect(renderHook(() => useThemeChoice()).result.current).toBe('system')
    const { result } = renderHook(() => useTheme())
    expect(result.current).toBe('light')
    setDevice(true)
    expect(result.current).toBe('dark')
    expect(mode()).toBe('dark')
    setDevice(false)
    expect(result.current).toBe('light')
  })
  test('starts dark on a dark device', () => {
    deviceIsDark = true
    start()
    expect(mode()).toBe('dark')
  })
})

describe('Light and Dark', () => {
  test('a saved choice is kept, whatever the device says', () => {
    start('dark')
    expect(mode()).toBe('dark')
    stop()
    deviceIsDark = true
    start('light')
    expect(mode()).toBe('light')
  })
  test('choosing one saves it and stops following the device; System follows it again', () => {
    start()
    act(() => chooseTheme('light'))
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    setDevice(true)
    expect(mode()).toBe('light')
    act(() => chooseTheme('system'))
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')
    expect(mode()).toBe('dark')
  })
})

test('with storage blocked, the choice still works until a reload', () => {
  const blocked = () => {
    throw new Error('blocked')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
  start()
  expect(mode()).toBe('light')
  act(() => chooseTheme('dark'))
  expect(mode()).toBe('dark')
})
