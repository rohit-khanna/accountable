import { expect, test } from 'vitest'
import { initials } from './people'

test.each([
  ['jane.doe@acme.com', 'JD'],
  ['jane@acme.com', 'J'],
  ['mary.ann.lee@acme.com', 'MA'],
  ['JANE.Doe@acme.com', 'JD'],
  ['jane..doe@acme.com', 'JD'],
])('%s has the initials %s', (email, expected) => {
  expect(initials(email)).toBe(expected)
})
