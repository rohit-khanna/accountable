import { useSyncExternalStore } from 'react'
import { SESSION_STORAGE_KEY, supabase } from './supabase'

export const WRONG_PASSWORD = "That email and password don't match. Check them and try again."
export const NO_CONNECTION = 'Could not sign in. Check your internet connection and try again.'

// Supabase's answer to a wrong email, a wrong password, or one left empty.
const BAD_REQUEST = 400

let email: string | null = null
const listeners = new Set<() => void>()

function setEmail(next: string | null) {
  if (next === email) return
  email = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Reads the sign-in saved in this browser, then follows it as it changes, in other tabs too. */
export async function startSession() {
  supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null))
  const { data } = await supabase.auth.getSession()
  setEmail(data.session?.user.email ?? null)
}

/** The signed-in person's email, or null when signed out. */
export const useSession = (): string | null => useSyncExternalStore(subscribe, () => email)

/** Calls back each time the person is signed out. */
export function onSignedOut(callback: () => void) {
  return subscribe(() => email === null && callback())
}

/** The token to send to the backend, renewed first if it has run out. */
export async function accessToken(): Promise<string | undefined> {
  const { data, error } = await supabase.auth.getSession()
  // The token could not be renewed, for example with no connection. Failing here keeps the person signed in.
  if (error) throw error
  return data.session?.access_token
}

/** Throws an error with a message for the person if signing in fails. */
export async function signIn(address: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: address, password })
  if (error) throw new Error(error.status === BAD_REQUEST ? WRONG_PASSWORD : NO_CONNECTION)
}

/** Signs out of this browser only. Supabase's default would sign the person out everywhere. */
export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  // Supabase keeps the sign-in if it can't be reached. Forget it anyway: the person asked to leave.
  if (error) localStorage.removeItem(SESSION_STORAGE_KEY)
  setEmail(null)
}
