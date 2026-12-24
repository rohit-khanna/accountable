import { expect, test } from 'vitest'
import { formatPrice, PRICE_MESSAGE, parsePrice, priceInput, TOO_HIGH_MESSAGE } from './cents'

test('a price always shows its cents', () => {
  expect(formatPrice(4950)).toBe('$49.50')
  expect(formatPrice(120_000)).toBe('$1,200.00')
  expect(formatPrice(0)).toBe('$0.00')
  expect(formatPrice(100_000_000)).toBe('$1,000,000.00')
})

test('an edit starts from the price in dollars', () => {
  expect(priceInput(185_050)).toBe('1850.50')
})

test.each([
  ['49.50', 4950],
  ['49.5', 4950],
  ['49', 4900],
  [' $1,200.05 ', 120_005],
  ['0', 0],
  ['1000000', 100_000_000],
])('"%s" is %i cents', (text, cents) => {
  expect(parsePrice(text)).toEqual({ cents })
})

test.each(['', 'abc', '-5', '49.505', '1.', '.5', '4 9'])('"%s" is not a price', (text) => {
  expect(parsePrice(text)).toEqual({ error: PRICE_MESSAGE })
})

test('more than a million dollars is too high', () => {
  expect(parsePrice('1000000.01')).toEqual({ error: TOO_HIGH_MESSAGE })
})
