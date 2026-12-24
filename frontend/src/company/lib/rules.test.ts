import { expect, test } from 'vitest'
import { formatTaxRate, parseTaxRate, parseTerms, TAX_RATE_MESSAGE, TERMS_MESSAGE } from './rules'

test.each([
  ['0', 0],
  ['8.875', 8875],
  [' 8.8 ', 8800],
  ['6.25%', 6250],
  ['100', 100_000],
  ['100.000', 100_000],
])('reads the rate %s as %i thousandths', (text, thousandths) => {
  expect(parseTaxRate(text)).toEqual({ thousandths })
})

test.each(['', '150', '100.001', '-1', '8.8755', '8,875', 'abc', '.5'])('refuses the rate "%s"', (text) => {
  expect(parseTaxRate(text)).toEqual({ error: TAX_RATE_MESSAGE })
})

test.each([
  [0, '0'],
  [8875, '8.875'],
  [8800, '8.8'],
  [6250, '6.25'],
  [6000, '6'],
  [100_000, '100'],
  [5, '0.005'],
])('shows %i thousandths as %s', (thousandths, text) => {
  expect(formatTaxRate(thousandths)).toBe(text)
})

test.each([
  ['0', 0],
  [' 30 ', 30],
  ['365', 365],
])('reads the terms %s as %i days', (text, days) => {
  expect(parseTerms(text)).toEqual({ days })
})

test.each(['', '366', '400', '-1', '1.5', 'thirty'])('refuses the terms "%s"', (text) => {
  expect(parseTerms(text)).toEqual({ error: TERMS_MESSAGE })
})
