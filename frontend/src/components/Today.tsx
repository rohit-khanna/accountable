import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { api } from '../api'
import { fullDate, shortDate, toLocalInput } from '../lib/format'
import { useCompact } from '../lib/narrow'

/** Today's date in the app's own time zone, US Eastern. */
export default function Today() {
  // Draws again on each change of page, so the date is right after midnight.
  useLocation()
  // Below 1440 px the short date leaves room in the top bar.
  const compact = useCompact()
  const { data } = useQuery({ queryKey: ['time-zones'], queryFn: api.timeZones })
  if (!data) return null
  const now = new Date()
  const [day] = toLocalInput(now, data.default).split('T')
  return (
    <time className="today" dateTime={day}>
      {compact ? shortDate(now, data.default) : fullDate(now, data.default)}
    </time>
  )
}
