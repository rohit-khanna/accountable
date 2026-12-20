import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { setWidth } from '../test-utils'
import { useNarrow, usePhone } from './narrow'

afterEach(() => vi.unstubAllGlobals())

test.each([
  { width: 375, narrow: true, phone: true },
  { width: 767, narrow: true, phone: true },
  { width: 768, narrow: true, phone: false },
  { width: 1279, narrow: true, phone: false },
  { width: 1280, narrow: false, phone: false },
])('at $width px, narrow is $narrow and phone is $phone', ({ width, narrow, phone }) => {
  setWidth(width)
  expect(renderHook(useNarrow).result.current).toBe(narrow)
  expect(renderHook(usePhone).result.current).toBe(phone)
})

test('the hooks follow the width, live', () => {
  setWidth(1440)
  const { result } = renderHook(useNarrow)
  expect(result.current).toBe(false)
  act(() => setWidth(800))
  expect(result.current).toBe(true)
})
