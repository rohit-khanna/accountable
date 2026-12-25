import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { moneyApi } from '../api'

/** The logo as an address the page can show, loaded once for each token. The logo can be up to 1 MB, so it isn't
 * sent with every document: the token changes with each new logo, so a new one is fetched only after a save. */
export function useLogo(token: string | null): string | null {
  const { data } = useQuery({
    queryKey: ['document-logo', token],
    queryFn: moneyApi.logo,
    enabled: token !== null,
    staleTime: Number.POSITIVE_INFINITY,
  })
  const [url, setUrl] = useState<string | null>(null)
  // Made and revoked in one effect, so the address is never revoked while the page still shows it.
  useEffect(() => {
    if (!data || token === null) {
      setUrl(null)
      return
    }
    const made = URL.createObjectURL(data)
    setUrl(made)
    return () => URL.revokeObjectURL(made)
  }, [data, token])
  return url
}
