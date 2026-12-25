import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { auth, SESSION_STORAGE_KEY, setTestSession, TEST_EMAIL, TEST_TOKEN } from '../test-session'
import {
  accessToken,
  NO_CONNECTION,
  onSignedOut,
  signIn,
  signOut,
  useReadOnly,
  useSession,
  WRONG_PASSWORD,
} from './session'

afterEach(() => vi.clearAllMocks())

test('signing in and out updates the app', async () => {
  const { result } = renderHook(() => useSession())
  expect(result.current).toBe(TEST_EMAIL)
  await act(() => signOut())
  expect(result.current).toBeNull()
  await act(() => signIn('omar@acme.com', 'secret'))
  expect(result.current).toBe('omar@acme.com')
})

test('signing out is for this browser only', async () => {
  await signOut()
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

test('signing out works even when Supabase cannot be reached', async () => {
  localStorage.setItem(SESSION_STORAGE_KEY, 'saved')
  auth.signOut.mockResolvedValueOnce({ error: { message: 'Failed to fetch' } })
  const { result } = renderHook(() => useSession())
  await act(() => signOut())
  expect(result.current).toBeNull()
  expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
})

test('a sign-out in another tab signs this one out, and calls back once', () => {
  const cleared = vi.fn()
  const stop = onSignedOut(cleared)
  act(() => setTestSession('omar@acme.com'))
  expect(cleared).not.toHaveBeenCalled()
  act(() => setTestSession(null))
  expect(cleared).toHaveBeenCalledTimes(1)
  stop()
})

test.each([
  [400, WRONG_PASSWORD],
  [0, NO_CONNECTION],
  [500, NO_CONNECTION],
  [undefined, NO_CONNECTION],
])('a failed sign-in with status %s has its own message', async (status, message) => {
  auth.signInWithPassword.mockResolvedValueOnce({ error: { status, message: 'from Supabase' } })
  await expect(signIn('jane@acme.com', 'secret')).rejects.toThrow(message)
})

test('the token is the saved one; failing to renew it is an error and not a sign-out', async () => {
  expect(await accessToken()).toBe(TEST_TOKEN)
  const { result } = renderHook(() => useSession())
  auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: { message: 'Failed to fetch' } })
  await expect(accessToken()).rejects.toMatchObject({ message: 'Failed to fetch' })
  expect(result.current).toBe(TEST_EMAIL)
})

test('only the readonly role in app_metadata makes a person read-only', () => {
  const { result } = renderHook(() => useReadOnly())
  expect(result.current).toBe(false)
  act(() => setTestSession('viewer@acme.com', { role: 'readonly' }))
  expect(result.current).toBe(true)
  act(() => setTestSession('viewer@acme.com', { role: 'admin' }))
  expect(result.current).toBe(false)
  act(() => setTestSession('viewer@acme.com', { role: 'readonly' }))
  act(() => setTestSession(null))
  expect(result.current).toBe(false)
  act(() => setTestSession(TEST_EMAIL))
})
