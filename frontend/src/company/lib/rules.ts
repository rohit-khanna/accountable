// The same limits and messages as the backend's checks, so most mistakes are shown before saving.
export const MAX_TAX_RATE_THOUSANDTHS = 100_000
export const MAX_PAYMENT_TERMS_DAYS = 365
export const TAX_RATE_MESSAGE = 'Enter a tax rate from 0 to 100, with up to three decimal places, such as 8.875.'
export const TERMS_MESSAGE = 'Enter a whole number of days from 0 to 365.'
const THOUSANDTHS_PER_PERCENT = 1000
const DECIMALS = 3

// A whole number, then up to three decimals: "8", "8.8", "8.875".
const RATE = /^(\d+)(?:\.(\d{1,3}))?$/
const WHOLE = /^\d+$/

/** The thousandths in a rate typed as a percentage, such as "8.875%", or the message to show beside the field. */
export function parseTaxRate(text: string): { thousandths: number } | { error: string } {
  const match = RATE.exec(text.trim().replace(/%$/, '').trim())
  if (!match) return { error: TAX_RATE_MESSAGE }
  // "8.8" is 8.800%, so the decimals are padded to three digits.
  const thousandths = Number(match[1]) * THOUSANDTHS_PER_PERCENT + Number((match[2] ?? '').padEnd(DECIMALS, '0'))
  return thousandths > MAX_TAX_RATE_THOUSANDTHS ? { error: TAX_RATE_MESSAGE } : { thousandths }
}

/** A rate without trailing zeros: 8875 is "8.875", 6250 is "6.25" and 6000 is "6". */
export function formatTaxRate(thousandths: number): string {
  const whole = Math.floor(thousandths / THOUSANDTHS_PER_PERCENT)
  const decimals = String(thousandths % THOUSANDTHS_PER_PERCENT)
    .padStart(DECIMALS, '0')
    .replace(/0+$/, '')
  return decimals ? `${whole}.${decimals}` : String(whole)
}

/** The days typed, or the message to show beside the field. */
export function parseTerms(text: string): { days: number } | { error: string } {
  const plain = text.trim()
  if (!WHOLE.test(plain) || Number(plain) > MAX_PAYMENT_TERMS_DAYS) return { error: TERMS_MESSAGE }
  return { days: Number(plain) }
}
