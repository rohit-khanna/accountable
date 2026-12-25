// $1,000,000.00, the highest price a product can have.
export const MAX_PRICE_CENTS = 100_000_000
export const PRICE_MESSAGE = 'Enter a price in dollars and cents, such as 49.50.'
export const TOO_HIGH_MESSAGE = 'Enter a price of $1,000,000.00 or less.'
const CENTS_PER_DOLLAR = 100

const priceFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })

/** A price always with its cents, such as "$1,200.00". */
export function formatPrice(cents: number): string {
  return priceFormat.format(cents / CENTS_PER_DOLLAR)
}

/** A price as the form shows it for an edit, such as "1200.00". */
export function priceInput(cents: number): string {
  return (cents / CENTS_PER_DOLLAR).toFixed(2)
}

// Whole dollars, then up to two decimals: "49", "49.5", "49.50".
const DOLLARS = /^(\d+)(?:\.(\d{1,2}))?$/

/** What parsePrice says when the text isn't dollars and cents, or is over the top amount. */
export interface PriceMessages {
  invalid: string
  tooHigh: string
}

const PRICE_MESSAGES: PriceMessages = { invalid: PRICE_MESSAGE, tooHigh: TOO_HIGH_MESSAGE }

/** The cents in a price typed in dollars, such as "$1,200.5", or the message to show beside the field. */
export function parsePrice(
  text: string,
  messages: PriceMessages = PRICE_MESSAGES,
): { cents: number } | { error: string } {
  const plain = text.trim().replace(/^\$/, '').replaceAll(',', '')
  const match = DOLLARS.exec(plain)
  if (!match) return { error: messages.invalid }
  // "5" after the point is 50 cents, so the decimals are padded to two digits.
  const cents = Number(match[1]) * CENTS_PER_DOLLAR + Number((match[2] ?? '').padEnd(2, '0'))
  return cents > MAX_PRICE_CENTS ? { error: messages.tooHigh } : { cents }
}
