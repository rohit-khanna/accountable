import { expect, test } from 'vitest'
import { contrastHint, contrastWithWhite } from './contrast'

test('works out the contrast against white as the backend does', () => {
  expect(contrastWithWhite('#FFFFFF')).toBeCloseTo(1)
  expect(contrastWithWhite('#000000')).toBeCloseTo(21)
  expect(contrastWithWhite('#036b50')).toBeCloseTo(6.52, 2)
  expect(contrastWithWhite('#767676')).toBeGreaterThanOrEqual(4.5)
  expect(contrastWithWhite('#777777')).toBeLessThan(4.5)
})

test('a color that is not #RRGGBB has no contrast', () => {
  for (const color of ['036B50', '#036B5', '#GGGGGG', 'red', '']) expect(contrastWithWhite(color)).toBeNull()
})

test('the hint under the box', () => {
  expect(contrastHint('#036B50')).toBe('Contrast against white: 6.5 to 1. It needs at least 4.5 to 1.')
  expect(contrastHint('nope')).toMatch(/six digits/)
})
