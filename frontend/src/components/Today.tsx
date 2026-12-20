import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router'
import { api } from '../api'
import { fullDate, toLocalInput } from '../lib/format'

/** Today's date in the app's own time zone, US Eastern. */
export default function Today() {
  // Draws again on each change of page, so the date is right after midnight.
  useLocation()
  const { data } = useQuery({ queryKey: ['time-zones'], queryFn: api.timeZones })
  if (!data) return null
  const now = new Date()
  const [day] = toLocalInput(now, data.default).split('T')
  return (
    <time className="today" dateTime={day}>
      {fullDate(now, data.default)}
    </time>
  )
}
