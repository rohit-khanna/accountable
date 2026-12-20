import { afterEach, describe, expect, test, vi } from 'vitest'
import { isSearchShortcut, searchShortcut } from './shortcut'

afterEach(() => vi.restoreAllMocks())

const press = (key: string, held: KeyboardEventInit) => isSearchShortcut(new KeyboardEvent('keydown', { key, ...held }))

describe.each([
  { platform: 'MacIntel', hint: '⌘K', ariaKeys: 'Meta+K', held: { metaKey: true }, other: { ctrlKey: true } },
  { platform: 'Win32', hint: 'Ctrl K', ariaKeys: 'Control+K', held: { ctrlKey: true }, other: { metaKey: true } },
  {
    platform: 'Linux x86_64',
    hint: 'Ctrl K',
    ariaKeys: 'Control+K',
    held: { ctrlKey: true },
    other: { metaKey: true },
  },
])('on $platform', ({ platform, hint, ariaKeys, held, other }) => {
  const onPlatform = () => vi.spyOn(navigator, 'platform', 'get').mockReturnValue(platform)

  test('the hint names the keys', () => {
    onPlatform()
    expect(searchShortcut()).toEqual({ hint, ariaKeys })
  })

  test('only the exact keys count', () => {
    onPlatform()
    expect(press('k', held)).toBe(true)
    expect(press('K', held)).toBe(true)
    expect(press('k', {})).toBe(false)
    expect(press('k', other)).toBe(false)
    expect(press('k', { ...held, ...other })).toBe(false)
    expect(press('k', { ...held, shiftKey: true })).toBe(false)
    expect(press('k', { ...held, altKey: true })).toBe(false)
    // The browser's "Find in page".
    expect(press('f', held)).toBe(false)
  })
})
