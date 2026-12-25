import { useSyncExternalStore } from 'react'

// The same widths as the media queries in styles/narrow.css: keep the two in step.
const NARROW = '(max-width: 1279.98px)'
const PHONE = '(max-width: 767.98px)'
const COMPACT = '(max-width: 1439.98px)'

function subscribe(listener: () => void) {
  const queries = [NARROW, PHONE, COMPACT].map((query) => window.matchMedia(query))
  for (const query of queries) query.addEventListener('change', listener)
  return () => {
    for (const query of queries) query.removeEventListener('change', listener)
  }
}

/** True on phones, tablets and small windows, where lists replace tables and the pipeline shows one stage. */
export const useNarrow = (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(NARROW).matches)

/** True below 1440 px, where the top bar has no room for the long date, the Money menu's name or the long
 * search hint. */
export const useCompact = (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(COMPACT).matches)

/** True on phones only. */
export const usePhone = (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches)
