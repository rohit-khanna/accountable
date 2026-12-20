const MAX_INITIALS = 2

/** A person's initials, from the part of their email before the @: JD for jane.doe@acme.com. */
export function initials(email: string): string {
  return email
    .split('@')[0]
    .split('.')
    .filter(Boolean)
    .slice(0, MAX_INITIALS)
    .map((part) => part[0].toUpperCase())
    .join('')
}
