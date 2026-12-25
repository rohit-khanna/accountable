const moneyFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

/** Money in full, such as "$12,500". */
export function money(value: number): string {
  return moneyFormat.format(value)
}

/** Short money for chart axes, such as "$50K". */
export function moneyShort(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `$${+(value / 1_000_000).toFixed(1)}M`
  if (Math.abs(value) >= 1000) return `$${Math.round(value / 1000)}K`
  return money(value)
}

/** The browser's short name for a zone at a moment, such as "EST" or "GMT+5:30". */
export function zoneName(zone: string, at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    timeZoneName: 'short',
  }).formatToParts(at)
  return parts.find((p) => p.type === 'timeZoneName')?.value ?? zone
}

/** A date only ("2026-12-10") with its zone: "Dec 10, 2026 EST". */
export function formatDate(day: string | null, zone: string): string {
  if (!day) return ''
  const [y, m, d] = day.split('-').map(Number)
  const noon = new Date(Date.UTC(y, m - 1, d, 12))
  const text = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(noon)
  return `${text} ${zoneName(zone, noon)}`
}

/** A moment (UTC ISO) in a zone: "Dec 10, 2026, 3:15 PM EST". */
export function formatDateTime(iso: string, zone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso))
}

/** The full date at a moment in a zone, without the weekday: "December 19, 2026". */
export function fullDate(at: Date, zone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: zone, dateStyle: 'long' }).format(at)
}

/** A day with the month short, such as "Sep 30, 2026". */
export function shortDate(at: Date, zone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: zone, dateStyle: 'medium' }).format(at)
}

/** Month name from a key such as "2026-12". */
export function monthName(key: string, style: 'short' | 'long' | 'narrow' = 'short'): string {
  const [y, m] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: style }).format(new Date(Date.UTC(y, m - 1, 15)))
}

/** A moment as the value of a datetime-local input, in a zone ("2026-12-10T10:00"). */
export function toLocalInput(at: Date | string, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(at))
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}
