import { afterEach, expect, test, vi } from 'vitest'
import { auth, TEST_TOKEN } from '../test-session'
import { fakeApi, hasChanged, makeOrganization, Reply } from '../test-utils'
import { api } from './api'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const input = {
  name: 'Acme',
  website: null,
  industry: null,
  notes: null,
  time_zone: 'America/New_York',
  type: 'customer' as const,
}

test('every request sends the token', async () => {
  const { calls } = fakeApi({ 'GET /deals': [], 'POST /organizations': makeOrganization() })
  await api.deals()
  await api.createOrganization(input)
  expect(calls.map((c) => c.headers.Authorization)).toEqual([`Bearer ${TEST_TOKEN}`, `Bearer ${TEST_TOKEN}`])
})

test('a 401 ends the session', async () => {
  fakeApi({ 'GET /deals': new Reply(401, { detail: 'Sign in to continue.', field: null }) })
  await expect(api.deals()).rejects.toThrow('Sign in to continue.')
  expect(auth.signOut).toHaveBeenCalledTimes(1)
})

test('a 503 does not end the session', async () => {
  fakeApi({ 'GET /deals': new Reply(503, { detail: 'Could not check your sign-in.', field: null }) })
  await expect(api.deals()).rejects.toThrow('Could not check your sign-in.')
  expect(auth.signOut).not.toHaveBeenCalled()
})

test('an edit sends its version, and a refused one carries the latest record', async () => {
  const latest = makeOrganization({ name: 'Acme 2', version: 4 })
  const { sent } = fakeApi({ 'PUT /organizations/1': hasChanged(latest) })
  await expect(api.updateOrganization(1, input, 3)).rejects.toMatchObject({ status: 409, latest })
  expect(sent('PUT', '/organizations/1')[0].body).toEqual({ ...input, version: 3 })
})

test('search text is made safe for an address', async () => {
  const { calls } = fakeApi({ 'GET /search?q=a%26b%20%25': {} })
  await api.search('a&b %')
  expect(calls[0].path).toBe('/search?q=a%26b%20%25')
})
