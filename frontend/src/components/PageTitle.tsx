import { type ReactNode, useEffect, useState } from 'react'
import { RefreshIcon } from './Icons'

/** A fetch quicker than this shows no icon, so the icon does not flicker. */
const SHOW_AFTER_MS = 300

/** The page's title, with a refresh icon beside it while the page's data is being fetched. */
export default function PageTitle({
  children,
  fetching,
  className,
}: {
  children: ReactNode
  fetching: boolean
  className?: string
}) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!fetching) return
    const timer = setTimeout(() => setSlow(true), SHOW_AFTER_MS)
    return () => {
      clearTimeout(timer)
      setSlow(false)
    }
  }, [fetching])
  const shown = fetching && slow
  return (
    <div className="page-title">
      <h1 className={className}>{children}</h1>
      {/* Always here, so the page does not move when the icon appears. */}
      <span className="refresh" data-testid="refresh">
        {shown && <RefreshIcon />}
      </span>
      <span className="sr-only" aria-live="polite">
        {shown && 'Updating the data on this page'}
      </span>
    </div>
  )
}
