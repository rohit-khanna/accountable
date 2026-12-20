import { createClient } from '@supabase/supabase-js'

/** Where the browser keeps the sign-in. */
export const SESSION_STORAGE_KEY = 'accountable-session'

/** The one Supabase client. It is used for signing in only: the records come from the backend. */
export const supabase = createClient(import.meta.env.SUPABASE_URL, import.meta.env.SUPABASE_PUBLISHABLE_KEY, {
  auth: { storageKey: SESSION_STORAGE_KEY },
})
