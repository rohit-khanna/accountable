import { formatDate } from '../../lib/format'

const VALID_DAYS = 30
const MS_PER_DAY = 86_400_000
const NOON_HOUR = 12

const dayFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })

/** A date only, without its zone, as quote lists show it: "Jan 23, 2027". */
export function plainDate(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  return dayFormat.format(new Date(Date.UTC(y, m - 1, d, NOON_HOUR)))
}

/** Today in a zone, as "2026-12-24". The en-CA format writes dates that way. */
export function todayIn(zone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(at)
}

/** 30 days after a date, the valid-until date a new quote starts with. */
export function defaultValidUntil(created: string): string {
  const [y, m, d] = created.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + VALID_DAYS * MS_PER_DAY).toISOString().slice(0, 10)
}

/** "Sent by jane.doe@acme.com on Dec 24, 2026 EST": the day of a moment in the quote's zone. */
export function byOn(verb: string, person: string, at: string, zone: string): string {
  return `${verb} by ${person} on ${formatDate(todayIn(zone, new Date(at)), zone)}`
}
