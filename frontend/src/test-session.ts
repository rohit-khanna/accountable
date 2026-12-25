import { vi } from 'vitest'

/** A stand-in for lib/supabase, put in place by test-setup.ts. It never uses the network. */
export const SESSION_STORAGE_KEY = 'accountable-session'
export const TEST_EMAIL = 'jane.doe@acme.com'
export const TEST_TOKEN = 'test-token'

interface FakeSession {
  access_token: string
  user: { email: string; app_metadata?: { role?: string } }
}

let session: FakeSession | null = null
const followers = new Set<(event: string, session: FakeSession | null) => void>()

/** Signs a person in, or out with null, as if it happened in Supabase's library. */
export function setTestSession(email: string | null, appMetadata: { role?: string } = {}) {
  session = email ? { access_token: TEST_TOKEN, user: { email, app_metadata: appMetadata } } : null
  for (const follow of followers) follow(session ? 'SIGNED_IN' : 'SIGNED_OUT', session)
}

type AuthError = { status?: number; message: string } | null

export const auth = {
  getSession: vi.fn(
    async (): Promise<{ data: { session: FakeSession | null }; error: AuthError }> => ({
      data: { session },
      error: null,
    }),
  ),
  onAuthStateChange: (follow: (event: string, session: FakeSession | null) => void) => followers.add(follow),
  signInWithPassword: vi.fn(async ({ email }: { email: string; password: string }): Promise<{ error: AuthError }> => {
    setTestSession(email)
    return { error: null }
  }),
  signOut: vi.fn(async (_options: { scope: string }): Promise<{ error: AuthError }> => {
    setTestSession(null)
    return { error: null }
  }),
}

export const supabase = { auth }
