import { expect, test } from 'vitest'
import { makeBill } from '../test-data'
import { addDays, matchesFilter, parseAmounts } from './rules'

test('addDays crosses months and years', () => {
  expect(addDays('2026-12-15', 30)).toBe('2027-01-14')
  expect(addDays('2027-01-31', 30)).toBe('2027-03-02')
})

test('parseAmounts gives cents, and the amount must be more than zero', () => {
  expect(parseAmounts('800', '62.5')).toEqual({ errors: {}, amountCents: 80000, taxCents: 6250 })
  expect(parseAmounts('0', '0').errors).toEqual({ amount_cents: 'Enter an amount of more than $0.00.' })
  expect(parseAmounts('abc', '-1').errors).toEqual({
    amount_cents: 'Enter an amount in dollars and cents, such as 49.50.',
    tax_cents: 'Enter an amount in dollars and cents, such as 49.50.',
  })
  expect(parseAmounts('1000000.01', '0').errors.amount_cents).toBe('Enter an amount of $1,000,000.00 or less.')
})

test('the Unpaid filter includes the overdue bills', () => {
  const overdue = makeBill({ status: 'overdue' })
  const paid = makeBill({ status: 'paid' })
  expect(matchesFilter(overdue, 'unpaid')).toBe(true)
  expect(matchesFilter(paid, 'unpaid')).toBe(false)
  expect(matchesFilter(overdue, 'overdue')).toBe(true)
  expect(matchesFilter(paid, 'all')).toBe(true)
})
